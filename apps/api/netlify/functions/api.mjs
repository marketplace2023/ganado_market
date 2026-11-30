import { handleApi } from "../../dist/netlify.js"

export default handleApi

export const config = {
  path: ["/api", "/api/*"],
  preferStatic: true,
}
