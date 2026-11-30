import { useMutation, useQuery } from "@tanstack/react-query"
import {
  ApiError,
  formatDateTime,
  formatUsd,
  issuesToFieldErrors,
  updateProfileDto,
  type AuthUser,
  type ConsultaStatus,
  type CuentaResumen,
  type MiConsulta,
  type MiPuja,
} from "@workspace/shared"
import { ChangePasswordForm } from "@workspace/ui/components/auth-forms"
import { Button, buttonVariants } from "@workspace/ui/components/button"
import { EmptyState, StatCard } from "@workspace/ui/components/dashboard-shell"
import { FormField, StatusBadge } from "@workspace/ui/components/form-field"
import { Input } from "@workspace/ui/components/input"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { cn } from "cn"
import { ArrowRight, ClipboardList, Gavel, Heart, MessageSquare, Search, Store, Timer } from "lucide-react"
import { useState, type FormEvent } from "react"
import { Link } from "react-router"
import { toast } from "sonner"
import { AnimalPlaceholder } from "@/components/animal-placeholder"
import { CuentaHeader } from "@/components/cuenta-layout"
import { GANADERO_URL, api, useAuth } from "@/lib/api"
import { countdown, useNow } from "@/lib/use-now"

// ─── Resumen ─────────────────────────────────────────────────────────────────

export function CuentaResumenPage() {
  const { user } = useAuth()
  const { data: r } = useQuery({
    queryKey: ["cuenta", "resumen"],
    queryFn: () => api.get<CuentaResumen>("/me/resumen"),
  })
  return (
    <>
      <CuentaHeader title={`Hola, ${user?.name.split(" ")[0]}`} description="Todo lo que sigues en GanadoMarket, en un solo lugar." />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Link to="/mi-cuenta/favoritos" className="rounded-xl transition hover:ring-2 hover:ring-primary/30">
          <StatCard label="Favoritos" value={r?.favoritos ?? "–"} icon={Heart} />
        </Link>
        <Link to="/mi-cuenta/pujas" className="rounded-xl transition hover:ring-2 hover:ring-primary/30">
          <StatCard
            label="Pujas en remates en vivo"
            value={r?.pujasActivas ?? "–"}
            icon={Gavel}
            hint={r && r.pujasActivas > 0 ? `Vas ganando ${r.pujasGanando}` : undefined}
          />
        </Link>
        <Link to="/mi-cuenta/consultas" className="rounded-xl transition hover:ring-2 hover:ring-primary/30">
          <StatCard
            label="Consultas enviadas"
            value={r?.consultas ?? "–"}
            icon={MessageSquare}
            hint={r && r.consultas > 0 ? `${r.consultasRespondidas} respondidas` : undefined}
          />
        </Link>
        <Link to="/mi-cuenta/solicitudes" className="rounded-xl transition hover:ring-2 hover:ring-primary/30">
          <StatCard label="Solicitudes activas" value={r?.solicitudesActivas ?? "–"} icon={ClipboardList} />
        </Link>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border bg-card p-5">
          <p className="font-semibold">¿Qué quieres hacer?</p>
          <div className="mt-3 grid gap-2">
            <Link to="/ganado" className={cn(buttonVariants({ variant: "outline" }), "justify-start")}>
              <Search /> Buscar ganado
            </Link>
            <Link to="/subastas" className={cn(buttonVariants({ variant: "outline" }), "justify-start")}>
              <Gavel /> Ver remates en vivo
            </Link>
            <Link to="/solicitudes/nueva" className={cn(buttonVariants({ variant: "outline" }), "justify-start")}>
              <ClipboardList /> Publicar lo que busco
            </Link>
          </div>
        </div>
        <VenderCard />
      </div>
    </>
  )
}

// ─── Quiero vender ───────────────────────────────────────────────────────────

/**
 * Convierte la cuenta en ganadero (mismo correo y contraseña) y abre el panel.
 * En el sitio único de Netlify el panel comparte dominio: se le pasa la sesión para no pedir login.
 */
function VenderCard() {
  const { user, setUser } = useAuth()
  const esGanadero = Boolean(user?.roles.includes("ganadero"))

  function abrirPanel(ruta: string) {
    if (GANADERO_URL.startsWith("/")) {
      const token = api.token.get()
      try {
        if (token) localStorage.setItem("gm_ganadero_token", token)
      } catch {
        /* sin almacenamiento: el panel pedirá iniciar sesión */
      }
      window.location.assign(`${GANADERO_URL}/${ruta}`)
    } else {
      toast.info("Ingresa al panel del ganadero con tu mismo correo y contraseña.")
      window.open(`${GANADERO_URL}/login`, "_blank", "noopener")
    }
  }

  const activar = useMutation({
    mutationFn: () => api.post<AuthUser>("/me/ganadero"),
    onSuccess: (u) => {
      setUser(u)
      toast.success("¡Listo! Tu cuenta ya puede vender. Ahora registra tu finca.")
      abrirPanel("fincas/nueva")
    },
    onError: (e) => toast.error(e.message),
  })

  return (
    <div className="flex flex-col rounded-xl bg-primary p-5 text-primary-foreground">
      <Store className="size-6 opacity-80" />
      {esGanadero ? (
        <>
          <p className="mt-3 text-lg font-semibold">Tu cuenta también es de ganadero</p>
          <p className="mt-1 text-sm text-primary-foreground/80">
            Administra tus fincas, anuncios, consultas y remates desde tu panel.
          </p>
          <Button variant="secondary" className="mt-4 self-start" onClick={() => abrirPanel("")}>
            Ir a mi panel de ganadero <ArrowRight />
          </Button>
        </>
      ) : (
        <>
          <p className="mt-3 text-lg font-semibold">¿Quieres vender ganado?</p>
          <p className="mt-1 text-sm text-primary-foreground/80">
            Activa tu cuenta de ganadero con el mismo correo y contraseña. Publicar es gratis.
          </p>
          <Button
            variant="secondary"
            className="mt-4 self-start"
            disabled={activar.isPending}
            onClick={() => activar.mutate()}
          >
            {activar.isPending ? "Activando…" : "Quiero vender"} <ArrowRight />
          </Button>
        </>
      )}
    </div>
  )
}

// ─── Mis pujas ───────────────────────────────────────────────────────────────

function estadoPuja(p: MiPuja): { status: string; label: string } {
  if (p.subastaStatus === "en_vivo") return p.ganando ? { status: "activa", label: "Vas ganando" } : { status: "rechazada", label: "Te superaron" }
  if (p.subastaStatus === "finalizada") return p.ganando ? { status: "activa", label: "Ganaste" } : { status: "cerrada", label: "No ganaste" }
  if (p.subastaStatus === "cancelada") return { status: "cancelada", label: "Remate cancelado" }
  return { status: "programada", label: "Programado" }
}

export function CuentaPujasPage() {
  const now = useNow(1000)
  const { data, isLoading } = useQuery({
    queryKey: ["cuenta", "pujas"],
    queryFn: () => api.get<MiPuja[]>("/me/pujas"),
    refetchInterval: (q) => (q.state.data?.some((p) => p.subastaStatus === "en_vivo") ? 10_000 : false),
  })
  return (
    <>
      <CuentaHeader title="Mis pujas" description="Los lotes de remates en los que participas y cómo vas en cada uno." />
      {isLoading ? (
        <Skeleton className="h-40 rounded-xl" />
      ) : data?.length ? (
        <div className="space-y-3">
          {data.map((p) => {
            const e = estadoPuja(p)
            const enVivo = p.subastaStatus === "en_vivo"
            return (
              <div key={p.loteId} className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center">
                <Link to={`/ganado/${p.anuncioSlug}`} className="size-20 shrink-0 overflow-hidden rounded-lg bg-muted">
                  {p.thumbnailUrl ? <img src={p.thumbnailUrl} alt="" className="size-full object-cover" /> : <AnimalPlaceholder especie="bovino" />}
                </Link>
                <div className="min-w-0 flex-1">
                  <Link to={`/subastas/${p.subastaSlug}`} className="text-xs font-medium text-primary hover:underline">
                    {p.subastaTitle} · Lote {p.orden}
                  </Link>
                  <p className="truncate font-semibold">{p.anuncioTitle}</p>
                  <p className="text-sm text-muted-foreground">
                    Tu mejor puja <strong className="text-foreground tabular-nums">{formatUsd(p.miMejorPujaUsd)}</strong> · puja más alta{" "}
                    <strong className="text-foreground tabular-nums">{formatUsd(p.mejorPujaUsd)}</strong> · {p.pujasCount} {p.pujasCount === 1 ? "puja" : "pujas"}
                  </p>
                  {enVivo && (
                    <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium tabular-nums">
                      <Timer className="size-3.5 text-primary" /> Cierra en {countdown(p.endsAt, now)}
                    </p>
                  )}
                  {p.subastaStatus === "finalizada" && p.ganando && (
                    <p className="mt-1 text-xs text-muted-foreground">El ganadero se pondrá en contacto contigo para el pesaje y la entrega.</p>
                  )}
                </div>
                <div className="flex items-center gap-2 sm:flex-col sm:items-end">
                  <StatusBadge status={e.status} label={e.label} />
                  {enVivo && !p.ganando && (
                    <Link to={`/subastas/${p.subastaSlug}`} className={buttonVariants({ size: "sm" })}>
                      <Gavel /> Pujar de nuevo
                    </Link>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <EmptyState
          icon={Gavel}
          title="Aún no participas en remates"
          description="Puja por lotes de ganado desde cualquier parte del país."
          action={<Link to="/subastas" className={buttonVariants()}>Ver remates</Link>}
        />
      )}
    </>
  )
}

// ─── Mis consultas ───────────────────────────────────────────────────────────

const CONSULTA_COMPRADOR: Record<ConsultaStatus, { status: string; label: string }> = {
  nueva: { status: "nueva", label: "Enviada, sin respuesta" },
  respondida: { status: "respondida", label: "Respondida" },
  cerrada: { status: "cerrada", label: "Cerrada" },
}

export function CuentaConsultasPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["cuenta", "consultas"],
    queryFn: () => api.get<MiConsulta[]>("/me/consultas"),
  })
  return (
    <>
      <CuentaHeader
        title="Mis consultas"
        description="Las preguntas que enviaste a los ganaderos. Te responden por WhatsApp al teléfono que indicaste."
      />
      {isLoading ? (
        <Skeleton className="h-40 rounded-xl" />
      ) : data?.length ? (
        <div className="space-y-3">
          {data.map((c) => {
            const e = CONSULTA_COMPRADOR[c.status]
            const disponible = c.anuncioStatus === "publicado"
            return (
              <div key={c.id} className="flex gap-3 rounded-xl border bg-card p-4">
                <div className="size-16 shrink-0 overflow-hidden rounded-lg bg-muted">
                  {c.thumbnailUrl ? <img src={c.thumbnailUrl} alt="" className="size-full object-cover" /> : <AnimalPlaceholder especie="bovino" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      {disponible ? (
                        <Link to={`/ganado/${c.anuncioSlug}`} className="font-semibold hover:underline">{c.anuncioTitle}</Link>
                      ) : (
                        <p className="font-semibold">{c.anuncioTitle} <span className="text-xs font-normal text-muted-foreground">(ya no está publicado)</span></p>
                      )}
                      <p className="text-xs text-muted-foreground">{c.fincaName} · {formatDateTime(c.createdAt)}</p>
                    </div>
                    <StatusBadge status={e.status} label={e.label} />
                  </div>
                  <p className="mt-2 rounded-lg bg-muted/60 p-2.5 text-sm whitespace-pre-line">{c.message}</p>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <EmptyState
          icon={MessageSquare}
          title="Aún no envías consultas"
          description="Desde cualquier anuncio puedes preguntarle al ganadero por peso, sanidad o entrega."
          action={<Link to="/ganado" className={buttonVariants()}>Buscar ganado</Link>}
        />
      )}
    </>
  )
}

// ─── Mi perfil ───────────────────────────────────────────────────────────────

export function CuentaPerfilPage() {
  const { user, setUser } = useAuth()
  const [v, setV] = useState(() => ({
    name: user?.name ?? "",
    phone: user?.phone?.startsWith("58") ? `0${user.phone.slice(2)}` : (user?.phone ?? ""),
  }))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const save = useMutation({
    mutationFn: (dto: object) => api.put<AuthUser>("/auth/me", dto),
    onSuccess: (u) => {
      setUser(u)
      toast.success("Datos actualizados")
    },
    onError: (e) => {
      if (e instanceof ApiError) setErrors(e.fieldErrors())
      toast.error(e.message)
    },
  })

  function submit(e: FormEvent) {
    e.preventDefault()
    const parsed = updateProfileDto.safeParse(v)
    if (!parsed.success) return setErrors(issuesToFieldErrors(parsed.error.issues))
    setErrors({})
    save.mutate(parsed.data)
  }

  return (
    <>
      <CuentaHeader title="Mi perfil" description="Tus datos de contacto y la seguridad de tu cuenta." />
      <div className="grid gap-4 xl:grid-cols-2">
        <form onSubmit={submit} noValidate className="space-y-4 rounded-xl border bg-card p-5">
          <p className="font-semibold">Datos personales</p>
          <FormField label="Correo electrónico" hint="Para cambiarlo escribe a soporte.">
            <Input value={user?.email ?? ""} disabled />
          </FormField>
          <FormField label="Nombre y apellido" error={errors.name}>
            <Input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
          </FormField>
          <FormField label="Teléfono / WhatsApp" error={errors.phone} hint="Lo usamos para rellenar tus consultas.">
            <Input inputMode="tel" placeholder="0414-1234567" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} />
          </FormField>
          <Button type="submit" disabled={save.isPending}>Guardar datos</Button>
        </form>
        <div className="rounded-xl border bg-card p-5">
          <p className="mb-4 font-semibold">Cambiar contraseña</p>
          <ChangePasswordForm onSubmit={(dto) => api.put("/me/password", dto)} />
        </div>
      </div>
      <div className="mt-4">
        <VenderCard />
      </div>
    </>
  )
}
