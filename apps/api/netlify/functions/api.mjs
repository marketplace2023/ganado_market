import { handleApi } from "../../dist/netlify.js"

export default handleApi

// La función atiende todo /api. Las imágenes del demo son archivos estáticos del sitio, por eso
// se excluyen. No usar `preferStatic`: con él, la regla SPA `/* /index.html 200` le ganaba a la
// función y /api devolvía la página del marketplace en lugar del API.
export const config = {
  path: ["/api", "/api/*"],
  excludedPath: ["/api/demo-images/*"],
}
