import { createApp } from "#app.ts"
import { getPublicSettings } from "#modules/catalogo/settings.ts"

const app = createApp({ netlify: true })

export function handleApi(request: Request) {
  return app.fetch(request)
}

export async function actualizarBcv() {
  await getPublicSettings()
  return new Response(null, { status: 204 })
}
