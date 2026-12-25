import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { generateCatalogSource } from "./lib/generate-catalog.js";

const target = fileURLToPath(new URL("../src/catalog/generated.ts", import.meta.url));
const source = generateCatalogSource();
const check = process.argv.includes("--check");

if (check) {
  let current = "";
  try {
    current = readFileSync(target, "utf8");
  } catch (error) {
    const code = error instanceof Error && "code" in error ? String(error.code) : "unknown";
    console.error(
      code === "ENOENT"
        ? `Chybí vygenerovaný katalog: ${target}`
        : `Vygenerovaný katalog nelze přečíst (${code}): ${target}`
    );
    process.exit(1);
  }
  if (current !== source) {
    console.error("Katalog neodpovídá snapshotu OpenAPI. Spusť: npm run catalog:generate");
    process.exit(1);
  }
  console.log("Katalog je v souladu se snapshotem OpenAPI.");
} else {
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, source, "utf8");
  console.log(`Vygenerováno: ${target}`);
}
