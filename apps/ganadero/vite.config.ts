import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

const API = process.env.VITE_API_PROXY ?? "http://localhost:4000"

// El frontend llama a /api/* y Vite lo reenvía al backend (en producción lo hace Netlify).
// En el sitio único de Netlify este panel vive en /ganadero/ (VITE_BASE_PATH lo fija el build).
export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? "/",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
  server: {
    port: 5174,
    strictPort: true,
    proxy: {
      "/api": { target: API, changeOrigin: true, rewrite: (p) => p.replace(/^\/api/, "") },
      "/uploads": { target: API, changeOrigin: true },
    },
  },
})
