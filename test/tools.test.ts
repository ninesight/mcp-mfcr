import { describe, expect, it, vi } from "vitest";

import { MfError } from "../src/errors.js";
import type { MfClient } from "../src/mf/client.js";
import { describeDataset, listDatasets, queryDataset } from "../src/tools/service.js";
import {
  describeDatasetInputSchema,
  describeDatasetOutputSchema,
  listDatasetsInputSchema,
  listDatasetsOutputSchema,
  queryDatasetOutputSchema
} from "../src/tools/schemas.js";
import { toolErrorPayload, toolErrorResult } from "../src/tools/errors.js";

describe("tool service", () => {
  it("list_mf_datasets vrací všech šest datasetů bez síťového volání", () => {
    const output = listDatasets();
    expect(listDatasetsOutputSchema.parse(output)).toEqual(output);
    expect(output.datasets.map((dataset) => dataset.name)).toEqual([
      "faktury",
      "paragraf",
      "penzijni_sporeni",
      "polozka",
      "smlouva",
      "smlouva_faktura"
    ]);
    expect(output.datasets).toHaveLength(6);
    expect(output.api_version).toBe("12.2.3");
    expect(output.datasets.find((dataset) => dataset.name === "faktury")).toMatchObject({
      tier: "large",
      field_count: 20
    });
  });

  it("describe_mf_dataset vrací pole, politiku, řazení a poznámky", () => {
    const output = describeDataset({ dataset: "penzijni_sporeni" });
    expect(describeDatasetOutputSchema.parse(output)).toEqual(output);
    expect(output.dataset).toBe("penzijni_sporeni");
    expect(output.policy).toMatchObject({
      tier: "small",
      default_limit: 20,
      max_limit: 100,
      total_requires_filter: false
    });
    expect(output.default_sort).toEqual([
      { field: "rok", direction: "asc" },
      { field: "ctvrtleti", direction: "asc" }
    ]);
    expect(output.fields.find((field) => field.name === "rok")?.filter_ops).toContain("gte");
    expect(output.notes.join(" ")).toContain('"NaN"');
  });

  it("validuje vstupy a výstupy přes strict schémata", () => {
    expect(listDatasetsInputSchema.safeParse({}).success).toBe(true);
    expect(listDatasetsInputSchema.safeParse({ x: 1 }).success).toBe(false);
    expect(describeDatasetInputSchema.safeParse({ dataset: "smlouva" }).success).toBe(true);
    expect(describeDatasetInputSchema.safeParse({ dataset: "tajne" }).success).toBe(false);
    expect(describeDatasetInputSchema.safeParse({ dataset: "smlouva", x: 1 }).success).toBe(false);
  });

  it("describeDataset odmítne neplatný vstup přes MfError", () => {
    expect(() => describeDataset({ dataset: "tajne" as never })).toThrow(MfError);
  });

  it("query_mf_dataset zkompiluje dotaz, zavolá klienta a naformátuje výsledek", async () => {
    const query = vi.fn(async () => ({
      rows: [{ cislo_smlouvy: "1", castka: 10 }],
      total: 1
    }));
    const client = { query } as unknown as MfClient;
    const output = await queryDataset(
      { dataset: "smlouva", filters: [{ field: "castka", op: "gte", value: 10 }], limit: 5 },
      client
    );
    expect(queryDatasetOutputSchema.parse(output)).toEqual(output);
    expect(query).toHaveBeenCalledTimes(1);
    expect(output).toMatchObject({
      dataset: "smlouva",
      returned: 1,
      limit: 5,
      offset: 0,
      has_more: false,
      total: 1
    });
  });

  it("chybový výsledek nese stabilní kód, českou zprávu a žádný stack", () => {
    const error = new MfError("POLICY_LIMIT", "Příliš velký limit.", { allowedLimit: 20 });
    const payload = toolErrorPayload(error);
    expect(payload).toEqual({
      error: {
        code: "POLICY_LIMIT",
        message: "Příliš velký limit.",
        details: { allowedLimit: 20 }
      }
    });
    const result = toolErrorResult(error);
    expect(result.isError).toBe(true);
    expect(result.content[0]).toMatchObject({ type: "text" });
    const text = result.content[0]?.type === "text" ? result.content[0].text : "";
    expect(text).toContain("POLICY_LIMIT");
    expect(text).not.toContain("stack");
  });

  it("neznámou chybu nepropíše ani neunese její text", () => {
    const payload = toolErrorPayload(new Error("TAJNY-INTERNI-TEXT"));
    expect(payload).toEqual({
      error: {
        code: "INTERNAL_ERROR",
        message: "Interní chyba serveru. Zkus to později."
      }
    });
    expect(JSON.stringify(toolErrorResult(new Error("TAJNY-INTERNI-TEXT")))).not.toContain(
      "TAJNY-INTERNI-TEXT"
    );
  });
});
