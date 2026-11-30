import { env } from "#env.ts"
import { authRequired, type AppEnv } from "#modules/shared/http/auth.ts"
import { badRequest, HttpError } from "#modules/shared/http/errors.ts"
import { MAX_FOTO_MB_NETLIFY } from "@workspace/shared"
import { createHash, randomUUID } from "node:crypto"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { Hono } from "hono"

const ALLOWED = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
])
export const UPLOADS_DIR = join(process.cwd(), "uploads")

const cloudinaryEnabled = () =>
  Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET)

/** Subida firmada a Cloudinary vía REST (sin SDK). */
async function uploadToCloudinary(file: File) {
  const timestamp = Math.floor(Date.now() / 1000)
  const folder = "ganado-market"
  const signature = createHash("sha1")
    .update(`folder=${folder}&timestamp=${timestamp}${env.CLOUDINARY_API_SECRET}`)
    .digest("hex")
  const form = new FormData()
  form.append("file", file)
  form.append("api_key", env.CLOUDINARY_API_KEY!)
  form.append("timestamp", String(timestamp))
  form.append("folder", folder)
  form.append("signature", signature)
  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`,
    { method: "POST", body: form, signal: AbortSignal.timeout(18_000) }
  )
  if (!res.ok) throw new Error(`Cloudinary respondió ${res.status}: ${await res.text()}`)
  const data = (await res.json()) as { secure_url: string }
  return data.secure_url
}

/** Fallback de desarrollo: guarda en ./uploads y se sirve en /uploads/*. */
async function uploadToDisk(file: File, ext: string) {
  await mkdir(UPLOADS_DIR, { recursive: true })
  const name = `${randomUUID()}.${ext}`
  await writeFile(join(UPLOADS_DIR, name), Buffer.from(await file.arrayBuffer()))
  return `/uploads/${name}`
}

export function createMediaRoutes(netlify: boolean) {
  const routes = new Hono<AppEnv>()
  const maxMb = netlify ? MAX_FOTO_MB_NETLIFY : 5

  routes.post("/upload", authRequired, async (c) => {
    const body = await c.req.parseBody()
    const file = body.file
    if (!(file instanceof File)) throw badRequest("Adjunta una imagen en el campo 'file'")
    const ext = ALLOWED.get(file.type)
    if (!ext) throw badRequest("Formato no permitido (usa JPG, PNG o WebP)")
    if (file.size > maxMb * 1024 * 1024) throw badRequest(`La imagen supera ${maxMb} MB`)

    if (cloudinaryEnabled()) return c.json({ url: await uploadToCloudinary(file) }, 201)
    if (netlify) throw new HttpError(503, "El almacenamiento de fotos no está configurado")
    return c.json({ url: await uploadToDisk(file, ext) }, 201)
  })

  return routes
}
