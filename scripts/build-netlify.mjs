import { spawnSync } from "node:child_process"
import { cp, writeFile } from "node:fs/promises"

const app = process.argv[2]
if (!["web", "ganadero", "admin"].includes(app)) {
  throw new Error("Selecciona el sitio: web, ganadero o admin.")
}

function siteOrigin(key, fallback) {
  const raw = process.env[key] || fallback || ""
  const url = URL.canParse(raw) ? new URL(raw) : null
  if (!url || url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error(`Configura ${key} con el origen HTTPS del sitio, sin rutas ni parámetros.`)
  }
  return url.origin
}

const apiOrigin = app === "web" ? null : siteOrigin("NETLIFY_API_ORIGIN")
const links = apiOrigin
  ? { VITE_WEB_URL: siteOrigin("VITE_WEB_URL", apiOrigin) }
  : { VITE_GANADERO_URL: siteOrigin("VITE_GANADERO_URL") }
const npm = process.env.npm_execpath
if (!npm) throw new Error("Ejecuta este script con npm run build:netlify.")

for (const workspace of app === "web" ? ["api", "web"] : [app]) {
  const build = spawnSync(process.execPath, [npm, "run", "build", "-w", workspace], {
    cwd: new URL("..", import.meta.url),
    env: { ...process.env, ...links, VITE_NETLIFY_DEPLOY: "true" },
    stdio: "inherit",
  })
  if (build.error) throw build.error
  if (build.status !== 0) process.exit(build.status ?? 1)
}

const publish = new URL(`../apps/${app}/dist/`, import.meta.url)
if (app === "web") {
  await cp(
    new URL("../apps/api/assets/demo-images/", import.meta.url),
    new URL("api/demo-images/", publish),
    { recursive: true }
  )
}

// Ganadero y Administración conservan rutas relativas y reenvían al sitio web.
const routes = apiOrigin
  ? [`/api ${apiOrigin}/api 200!`, `/api/* ${apiOrigin}/api/:splat 200!`]
  : []
await writeFile(new URL("_redirects", publish), [...routes, "/* /index.html 200", ""].join("\n"))
