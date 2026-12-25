import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { compareOpenApi } from "../scripts/lib/compare-schema.js";
import { buildCatalog } from "../scripts/lib/generate-catalog.js";

type Doc = Record<string, unknown>;

const snapshot = JSON.parse(
  readFileSync(new URL("../schema/mf-openapi.json", import.meta.url), "utf8")
) as Doc;

function clone(): Doc {
  return structuredClone(snapshot);
}

describe("kontrola driftu OpenAPI", () => {
  it("stejný dokument nemá žádné rozdíly", () => {
    expect(compareOpenApi(snapshot, clone())).toEqual([]);
  });

  it("ohlásí změnu verze a nový nebo chybějící endpoint", () => {
    const live = clone();
    (live.info as { version: string }).version = "13.0.0";
    (live.paths as Record<string, unknown>)["/novy"] = {};
    delete (live.paths as Record<string, unknown>)["/polozka"];
    const diffs = compareOpenApi(snapshot, live).join("\n");
    expect(diffs).toContain("info.version");
    expect(diffs).toContain("/novy");
    expect(diffs).toContain("/polozka");
  });

  it("odmítne malý nebo nevalidní dokument místo tichého prázdného výsledku", () => {
    expect(() => compareOpenApi(snapshot, {})).toThrow();
    expect(() => compareOpenApi(null, clone())).toThrow();
    expect(() => compareOpenApi({ info: {}, paths: {}, definitions: {} }, {})).toThrow();
  });

  it("generátor odmítne neznámý typ pole místo tichého string fallbacku", () => {
    const live = clone();
    const definitions = live.definitions as Record<
      string,
      { properties: Record<string, { type: string; format?: string }> }
    >;
    const amount = definitions.faktury?.properties["částka"];
    if (!amount) throw new Error("fixture");
    amount.type = "object";
    delete amount.format;
    expect(() => buildCatalog(live as never)).toThrow("Nepodporovaný typ pole");
  });

  it("ohlásí přidané, odebrané a změněné pole včetně typu", () => {
    const live = clone();
    const definitions = live.definitions as Record<
      string,
      { properties: Record<string, { type: string }>; description?: string }
    >;
    const contract = definitions.smlouva;
    if (!contract) throw new Error("fixture");
    delete contract.properties.castka;
    contract.properties.novy_sloupec = { type: "string" };
    const invoice = definitions.faktury;
    if (!invoice) throw new Error("fixture");
    const amount = invoice.properties["částka"];
    if (!amount) throw new Error("fixture");
    amount.type = "string";
    invoice.description = "Změněný popis";
    const diffs = compareOpenApi(snapshot, live).join("\n");
    expect(diffs).toContain("smlouva.castka");
    expect(diffs).toContain("smlouva.novy_sloupec");
    expect(diffs).toContain("faktury.částka");
    expect(diffs).toContain("faktury.description");
  });
});
