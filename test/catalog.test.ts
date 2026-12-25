import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { CATALOG, getDataset, getDatasetNames, requireDataset } from "../src/catalog/catalog.js";
import { generateCatalogSource, SNAPSHOT_DATE } from "../scripts/lib/generate-catalog.js";
import { DATASET_NAMES, FILTER_OPS } from "../src/catalog/types.js";

const openApi = JSON.parse(
  readFileSync(new URL("../schema/mf-openapi.json", import.meta.url), "utf8")
) as {
  info: { version: string };
  definitions: Record<
    string,
    { description?: string; properties: Record<string, { type: string; format?: string }> }
  >;
};

describe("katalog MF API", () => {
  it("obsahuje přesně všech šest datasetů v deterministickém pořadí", () => {
    expect(CATALOG.datasets.map((dataset) => dataset.name)).toEqual([...DATASET_NAMES].sort());
    expect(CATALOG.apiVersion).toBe("12.2.3");
  });

  it("odpovídá snapshotu OpenAPI ve jménech, typech a popisech", () => {
    for (const dataset of CATALOG.datasets) {
      const definition = openApi.definitions[dataset.name];
      expect(definition, `chybí definice ${dataset.name}`).toBeDefined();
      expect(dataset.description).toBe(definition?.description);
      expect(dataset.fields.map((field) => field.name).sort()).toEqual(
        Object.keys(definition?.properties ?? {}).sort()
      );
    }
  });

  it("normalizuje jména polí do NFC a mapuje typy", () => {
    const invoices = CATALOG.datasets.find((dataset) => dataset.name === "faktury");
    const amount = invoices?.fields.find((field) => field.name === "částka");
    expect(amount?.name.normalize("NFC")).toBe(amount?.name);
    expect(amount?.type).toBe("number");
    expect(invoices?.fields.find((field) => field.name === "číslo_faktury")?.type).toBe("string");
    expect(invoices?.fields.find((field) => field.name === "datum_vystavení")?.type).toBe("date");
  });

  it("nastavuje allowlist operátorů podle typu pole", () => {
    const contracts = CATALOG.datasets.find((dataset) => dataset.name === "smlouva");
    const amount = contracts?.fields.find((field) => field.name === "castka");
    const partner = contracts?.fields.find((field) => field.name === "nazev_partnera");
    const published = contracts?.fields.find((field) => field.name === "zverejnit_v_rs");
    expect(amount?.filterOps).toEqual(["eq", "neq", "lt", "lte", "gt", "gte", "in", "is_null"]);
    expect(partner?.filterOps).toEqual(["eq", "neq", "contains", "starts_with", "in", "is_null"]);
    expect(published?.filterOps).toEqual(["eq", "neq", "is_null"]);
    for (const ops of [amount?.filterOps, partner?.filterOps, published?.filterOps]) {
      for (const op of ops ?? []) expect(FILTER_OPS).toContain(op);
    }
  });

  it("drží politiku pro velké datasety", () => {
    const invoices = CATALOG.datasets.find((dataset) => dataset.name === "faktury");
    expect(invoices?.policy).toMatchObject({
      tier: "large",
      defaultLimit: 20,
      maxLimit: 100,
      unfilteredMaxLimit: 20,
      unfilteredMaxOffset: 0,
      totalRequiresFilter: true
    });
    expect(invoices?.policy.defaultSort.length).toBeGreaterThan(0);
    expect(invoices?.documentationUrl).toBe("https://data.mf.gov.cz/api/api-v1.html");
  });

  it("poskytuje lookup helpery a odmítne neznámý dataset", () => {
    expect(getDataset("smlouva")?.name).toBe("smlouva");
    expect(getDataset("tajne")).toBeUndefined();
    expect(requireDataset("faktury").policy.tier).toBe("large");
    expect(() => requireDataset("tajne")).toThrow("Neznámý dataset");
    expect(getDatasetNames()).toEqual([...DATASET_NAMES].sort());
  });

  it("generátor je deterministický a odpovídá commitnutému souboru", () => {
    const generated = generateCatalogSource();
    const committed = readFileSync(new URL("../src/catalog/generated.ts", import.meta.url), "utf8");
    expect(generated).toBe(committed);
    expect(generated).toContain(`"snapshotDate": "${SNAPSHOT_DATE}"`);
  });
});
