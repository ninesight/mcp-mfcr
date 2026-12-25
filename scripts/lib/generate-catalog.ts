import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { CURATED, DOCUMENTATION_URL, SNAPSHOT_DATE } from "../../src/catalog/curation.js";
import {
  DATASET_NAMES,
  type Catalog,
  type CatalogDataset,
  type CatalogField,
  type FieldType
} from "../../src/catalog/types.js";
import { filterOpsForType } from "../../src/catalog/curation.js";

interface OpenApiDocument {
  info: { version: string; description?: string };
  host?: string;
  basePath?: string;
  schemes?: string[];
  definitions: Record<
    string,
    { description?: string; properties: Record<string, { type?: string; format?: string }> }
  >;
  paths: Record<string, unknown>;
}

const SOURCE_URL = "https://data.mf.gov.cz/api/v1";
const OPENAPI_PATH = fileURLToPath(new URL("../../schema/mf-openapi.json", import.meta.url));

function readOpenApi(): OpenApiDocument {
  return JSON.parse(readFileSync(OPENAPI_PATH, "utf8")) as OpenApiDocument;
}

function fieldType(format: string | undefined, type: string | undefined): FieldType {
  if (format === "date") return "date";
  if (format === "timestamp without time zone") return "timestamp";
  switch (type) {
    case "integer":
      return "integer";
    case "number":
      return "number";
    case "boolean":
      return "boolean";
    default:
      return "string";
  }
}

/**
 * Sestaví katalog ze snapshotu. Pořadí je deterministické: datasety podle jména,
 * pole v pořadí definice ve Swaggeru.
 */
export function buildCatalog(openApi: OpenApiDocument = readOpenApi()): Catalog {
  const available = new Set(Object.keys(openApi.definitions));
  const names = [...DATASET_NAMES].sort();
  for (const name of names) {
    if (!available.has(name) || !(`/${name}` in openApi.paths)) {
      throw new Error(`Snapshot OpenAPI neobsahuje očekávaný dataset: ${name}`);
    }
  }

  const datasets: CatalogDataset[] = names.map((name) => {
    const definition = openApi.definitions[name];
    if (!definition) throw new Error(`Chybí definice datasetu ${name}`);
    const curated = CURATED[name];
    if (!curated) throw new Error(`Chybí kurátorská politika pro ${name}`);

    const seen = new Set<string>();
    const fields: CatalogField[] = Object.entries(definition.properties).map(([rawName, schema]) => {
      const fieldName = rawName.normalize("NFC");
      if (seen.has(fieldName)) throw new Error(`Duplicitní pole ${name}.${fieldName}`);
      seen.add(fieldName);
      const type = fieldType(schema.format, schema.type);
      return {
        name: fieldName,
        type,
        nullable: true,
        filterOps: filterOpsForType(type),
        sortable: true
      };
    });

    for (const sort of curated.defaultSort) {
      if (!seen.has(sort.field)) {
        throw new Error(`Výchozí řazení ${name} odkazuje na neznámé pole ${sort.field}`);
      }
    }

    return {
      name,
      title: definition.description ?? name,
      description: definition.description ?? "",
      path: `/${name}`,
      documentationUrl: DOCUMENTATION_URL,
      policy: { ...curated.policy, defaultSort: curated.defaultSort },
      fields,
      notes: curated.notes
    };
  });

  return {
    apiVersion: openApi.info.version,
    snapshotDate: SNAPSHOT_DATE,
    sourceUrl: SOURCE_URL,
    documentationUrl: DOCUMENTATION_URL,
    datasets
  };
}

/** Vygeneruje obsah TypeScript souboru bez závislosti na čase běhu. */
export function generateCatalogSource(openApi: OpenApiDocument = readOpenApi()): string {
  const catalog = buildCatalog(openApi);
  return [
    "// Tento soubor je generovaný skriptem scripts/generate-catalog.ts. Neupravuj ručně.",
    'import type { Catalog } from "./types.js";',
    "",
    `export const GENERATED_CATALOG: Catalog = ${JSON.stringify(catalog, null, 2)};`,
    ""
  ].join("\n");
}

export { SNAPSHOT_DATE };
