import { db } from "#database/connection.ts"
import {
  anuncioMediaTable,
  anunciosTable,
  consultasTable,
  favoritosTable,
  fincasTable,
  pujasTable,
  rolesTable,
  solicitudesTable,
  subastaLotesTable,
  subastasTable,
  usersTable,
  usersToRolesTable,
} from "#database/schemas/index.ts"
import { authRequired, loadAuthUser, type AppEnv } from "#modules/shared/http/auth.ts"
import { fieldError } from "#modules/shared/http/errors.ts"
import { validate } from "#modules/shared/http/validator.ts"
import { checkPassword, hashPassword } from "#modules/shared/lib/utils.ts"
import { effectiveStatus } from "#modules/subastas/queries.ts"
import { changePasswordDto, type CuentaResumen, type MiPuja } from "@workspace/shared"
import { and, desc, eq, gt, sql } from "drizzle-orm"
import { Hono } from "hono"

/** Panel "Mi cuenta": todo lo del usuario con sesión iniciada. Cuelga de /me. */
export const cuentaRoutes = new Hono<AppEnv>()
cuentaRoutes.use(authRequired)

const thumbnail = sql<string | null>`(
  select m.url from ${anuncioMediaTable} m
  where m.anuncio_id = ${anunciosTable}."id"
  order by m.sort_order asc limit 1
)`

/** Lotes donde el usuario pujó, con su mejor oferta y si va ganando. */
async function misPujas(userId: number): Promise<MiPuja[]> {
  const rows = await db
    .select({
      loteId: subastaLotesTable.id,
      orden: subastaLotesTable.orden,
      subastaTitle: subastasTable.title,
      subastaSlug: subastasTable.slug,
      subastaStatus: subastasTable.status,
      startsAt: subastasTable.startsAt,
      endsAt: subastasTable.endsAt,
      anuncioTitle: anunciosTable.title,
      anuncioSlug: anunciosTable.slug,
      thumbnailUrl: thumbnail,
      miMejorPujaUsd: sql<number>`(
        select max(p.monto_usd)::float8 from ${pujasTable} p
        where p.lote_id = ${subastaLotesTable}."id" and p.user_id = ${userId}
      )`,
      mejorPujaUsd: sql<number>`(
        select max(p.monto_usd)::float8 from ${pujasTable} p
        where p.lote_id = ${subastaLotesTable}."id"
      )`,
      pujasCount: sql<number>`(
        select count(*)::int from ${pujasTable} p where p.lote_id = ${subastaLotesTable}."id"
      )`,
      ganando: sql<boolean>`coalesce((
        select p.user_id = ${userId} from ${pujasTable} p
        where p.lote_id = ${subastaLotesTable}."id"
        order by p.monto_usd desc, p.created_at asc limit 1
      ), false)`,
    })
    .from(subastaLotesTable)
    .innerJoin(subastasTable, eq(subastasTable.id, subastaLotesTable.subastaId))
    .innerJoin(anunciosTable, eq(anunciosTable.id, subastaLotesTable.anuncioId))
    .where(
      sql`exists (
        select 1 from ${pujasTable} p
        where p.lote_id = ${subastaLotesTable}."id" and p.user_id = ${userId}
      )`
    )
    .orderBy(desc(subastasTable.endsAt))

  return rows.map(({ startsAt, subastaStatus, ...r }) => ({
    ...r,
    subastaStatus: effectiveStatus({ status: subastaStatus, startsAt, endsAt: r.endsAt }),
    endsAt: r.endsAt.toISOString(),
  }))
}

cuentaRoutes.get("/resumen", async (c) => {
  const userId = c.get("user").id
  const [[favoritos], [consultas], [solicitudes], pujas] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(favoritosTable).where(eq(favoritosTable.userId, userId)),
    db
      .select({
        total: sql<number>`count(*)::int`,
        respondidas: sql<number>`count(*) filter (where ${consultasTable.status} <> 'nueva')::int`,
      })
      .from(consultasTable)
      .where(eq(consultasTable.userId, userId)),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(solicitudesTable)
      .where(
        and(
          eq(solicitudesTable.userId, userId),
          eq(solicitudesTable.status, "activa"),
          gt(solicitudesTable.expiresAt, new Date())
        )
      ),
    misPujas(userId),
  ])
  const activas = pujas.filter((p) => p.subastaStatus === "en_vivo")
  return c.json({
    favoritos: favoritos.n,
    pujasActivas: activas.length,
    pujasGanando: activas.filter((p) => p.ganando).length,
    consultas: consultas.total,
    consultasRespondidas: consultas.respondidas,
    solicitudesActivas: solicitudes.n,
  } satisfies CuentaResumen)
})

cuentaRoutes.get("/pujas", async (c) => c.json(await misPujas(c.get("user").id)))

cuentaRoutes.get("/consultas", async (c) => {
  const rows = await db
    .select({
      id: consultasTable.id,
      message: consultasTable.message,
      status: consultasTable.status,
      createdAt: consultasTable.createdAt,
      anuncioTitle: anunciosTable.title,
      anuncioSlug: anunciosTable.slug,
      anuncioStatus: anunciosTable.status,
      fincaName: fincasTable.name,
      thumbnailUrl: thumbnail,
    })
    .from(consultasTable)
    .innerJoin(anunciosTable, eq(anunciosTable.id, consultasTable.anuncioId))
    .leftJoin(fincasTable, eq(fincasTable.id, anunciosTable.fincaId))
    .where(eq(consultasTable.userId, c.get("user").id))
    .orderBy(desc(consultasTable.createdAt))
    .limit(200)
  return c.json(rows)
})

/** Cambiar la contraseña conociendo la actual (sirve en las tres apps). */
cuentaRoutes.put("/password", validate("json", changePasswordDto), async (c) => {
  const dto = c.req.valid("json")
  const userId = c.get("user").id
  const [row] = await db.select({ password: usersTable.password }).from(usersTable).where(eq(usersTable.id, userId))
  if (!row || !(await checkPassword(dto.currentPassword, row.password))) {
    throw fieldError("currentPassword", "La contraseña actual no es correcta")
  }
  await db.update(usersTable).set({ password: await hashPassword(dto.newPassword) }).where(eq(usersTable.id, userId))
  return c.body(null, 204)
})

/**
 * "Quiero vender": agrega el rol ganadero a la cuenta actual (mismo correo y contraseña),
 * en lugar de obligar a crear otra cuenta.
 */
cuentaRoutes.post("/ganadero", async (c) => {
  const userId = c.get("user").id
  const [role] = await db.select({ id: rolesTable.id }).from(rolesTable).where(eq(rolesTable.name, "ganadero"))
  if (!role) throw new Error('Rol "ganadero" no sembrado')
  await db.insert(usersToRolesTable).values({ userId, roleId: role.id }).onConflictDoNothing()
  const { status: _s, ...user } = (await loadAuthUser(userId))!
  return c.json(user)
})
