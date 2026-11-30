/**
 * Build del sitio único de Netlify:
 *   /            marketplace público (apps/web)
 *   /ganadero/   panel del ganadero (apps/ganadero)
 *   /admin/      panel de administración (apps/admin)
 *   /api/*       API de Hono como Netlify Function (apps/api)
 *
 * Los enlaces entre apps son relativos a la misma raíz, así que no hace falta
 * configurar URLs de compilación. Uso: npm run build:netlify
 */
import { spawnSync } from "node:child_process"
import { cp, rm, writeFile } from "node:fs/promises"

const npm = process.env.npm_execpath
if (!npm) throw new Error("Ejecuta este script con npm run build:netlify.")

const root = new URL("..", import.meta.url)
const common = { VITE_NETLIFY_DEPLOY: "true" }

/** Cada workspace con las variables que necesita para vivir bajo su ruta. */
const builds = [
  ["api", {}],
  ["web", { VITE_GANADERO_URL: "/ganadero" }],
  ["ganadero", { VITE_BASE_PATH: "/ganadero/", VITE_WEB_URL: "" }],
  ["admin", { VITE_BASE_PATH: "/admin/", VITE_WEB_URL: "" }],
]

for (const [workspace, vars] of builds) {
  const build = spawnSync(process.execPath, [npm, "run", "build", "-w", workspace], {
    cwd: root,
    env: { ...process.env, ...common, ...vars },
    stdio: "inherit",
  })
  if (build.error) throw build.error
  if (build.status !== 0) process.exit(build.status ?? 1)
}

const publish = new URL("apps/web/dist/", root)

// Los paneles se copian dentro del sitio web, en su subruta.
for (const panel of ["ganadero", "admin"]) {
  const target = new URL(`${panel}/`, publish)
  await rm(target, { recursive: true, force: true })
  await cp(new URL(`apps/${panel}/dist/`, root), target, { recursive: true })
}

// Imágenes ilustrativas del demo.
await cp(new URL("apps/api/assets/demo-images/", root), new URL("api/demo-images/", publish), {
  recursive: true,
})

// Cada SPA responde sus propias rutas; /api lo atiende la Function (ver netlify.toml).
await writeFile(
  new URL("_redirects", publish),
  [
    "/ganadero    /ganadero/index.html  200",
    "/ganadero/*  /ganadero/index.html  200",
    "/admin       /admin/index.html     200",
    "/admin/*     /admin/index.html     200",
    "/*           /index.html           200",
    "",
  ].join("\n")
)

console.log("\n✓ Sitio listo en apps/web/dist (/, /ganadero, /admin y /api)")
