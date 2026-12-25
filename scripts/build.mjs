import { rmSync } from "node:fs";

import { build } from "esbuild";

// Sestaví samostatný spustitelný soubor dist/index.js se všemi runtime
// závislostmi (@modelcontextprotocol/server, zod) vloženými dovnitř.
// Díky tomu server ke spuštění nepotřebuje npm install ani registr:
// stačí Node.js 22+ a `node dist/index.js`.
rmSync("dist", { recursive: true, force: true });

await build({
  entryPoints: ["src/index.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  outfile: "dist/index.js",
  logLevel: "info"
});
