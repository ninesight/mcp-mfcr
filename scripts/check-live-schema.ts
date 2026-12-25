import { readFileSync } from "node:fs";

import { compareOpenApi } from "./lib/compare-schema.js";

const SNAPSHOT_URL = new URL("../schema/mf-openapi.json", import.meta.url);
const LIVE_URL = "https://data.mf.gov.cz/api/v1";

async function main(): Promise<void> {
  const snapshot = JSON.parse(readFileSync(SNAPSHOT_URL, "utf8")) as unknown;
  const response = await fetch(LIVE_URL, {
    method: "GET",
    redirect: "error",
    headers: { Accept: "application/openapi+json, application/json" },
    signal: AbortSignal.timeout(20_000)
  });
  if (!response.ok) {
    throw new Error(`Živé OpenAPI odpovědělo HTTP ${response.status}.`);
  }
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("json")) {
    throw new Error(`Živé OpenAPI nevrátilo JSON (${contentType}).`);
  }
  const live = (await response.json()) as unknown;
  const differences = compareOpenApi(snapshot, live);
  if (differences.length > 0) {
    console.error("Živé OpenAPI se liší od snapshotu:");
    for (const difference of differences) console.error(`- ${difference}`);
    process.exit(1);
  }
  console.log("Živé OpenAPI odpovídá snapshotu.");
}

main().catch((error: unknown) => {
  console.error(
    `Kontrola driftu selhala: ${error instanceof Error ? error.message : "neznámá chyba"}`
  );
  process.exit(1);
});
