import { defineConfig } from "tsup"

// Genera las entradas ESM de Node y Netlify. Incluye @workspace/shared para que
// el runtime reciba JavaScript y no tenga que resolver el TypeScript del workspace.
export default defineConfig({
  entry: ["src/index.ts", "src/netlify.ts"],
  format: ["esm"],
  target: "node20",
  platform: "node",
  outDir: "dist",
  clean: true,
  sourcemap: true,
  noExternal: [/^@workspace\//],
})
