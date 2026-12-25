import type { DatasetName, DatasetPolicy, FieldType, FilterOp, SortSpec } from "./types.js";

/** Oficiální stránka dokumentace MF API. */
export const DOCUMENTATION_URL = "https://data.mf.gov.cz/api/api-v1.html";

/** Datum pořízení snapshotu OpenAPI; generátor nesmí používat aktuální čas. */
export const SNAPSHOT_DATE = "2026-12-25";

const COMMON_POLICY = {
  defaultLimit: 20,
  maxLimit: 100,
  maxOffset: 10_000,
  unfilteredMaxLimit: 100,
  unfilteredMaxOffset: 10_000,
  totalRequiresFilter: false
} as const;

/**
 * Ručně spravovaná část katalogu. Typy a názvy polí se generují ze snapshotu,
 * sem patří jen bezpečnostní politika a poznámky vyžadující lidské rozhodnutí.
 */
type PolicyWithoutSort = Omit<DatasetPolicy, "defaultSort">;

export const CURATED: Record<
  DatasetName,
  { policy: PolicyWithoutSort; defaultSort: SortSpec[]; notes: string[] }
> = {
  faktury: {
    policy: {
      ...COMMON_POLICY,
      tier: "large",
      maxOffset: 1000,
      unfilteredMaxLimit: 20,
      unfilteredMaxOffset: 0,
      totalRequiresFilter: true
    },
    defaultSort: [
      { field: "číslo_faktury", direction: "asc" },
      { field: "iri", direction: "asc" }
    ],
    notes: [
      "Tabulka obsahuje přes milion řádků; bez selektivního filtru (eq/in) je povolená jen první stránka do 20 řádků.",
      "Se selektivním filtrem eq/in je maximální offset 1000 a přesný počet je povolený.",
      "Pole typ_záznamu rozlišuje souhrnné a detailní záznamy.",
      "Částky jsou v měně uvedené v poli měna."
    ]
  },
  paragraf: {
    policy: { ...COMMON_POLICY, tier: "small" },
    defaultSort: [{ field: "id", direction: "asc" }],
    notes: ["Číselník odvětvového třídění státního rozpočtu."]
  },
  penzijni_sporeni: {
    policy: { ...COMMON_POLICY, tier: "small" },
    defaultSort: [
      { field: "rok", direction: "asc" },
      { field: "ctvrtleti", direction: "asc" }
    ],
    notes: [
      "Agregované statistiky po čtvrtletích; tabulka má malý počet řádků.",
      'Průměrová pole mohou v datech obsahovat řetězec "NaN", zejména pro roky před vznikem DPS.'
    ]
  },
  polozka: {
    policy: { ...COMMON_POLICY, tier: "small" },
    defaultSort: [{ field: "id", direction: "asc" }],
    notes: ["Číselník druhového třídění státního rozpočtu."]
  },
  smlouva: {
    policy: { ...COMMON_POLICY, tier: "medium" },
    defaultSort: [
      { field: "cislo_smlouvy", direction: "asc" },
      { field: "datum_ucinnosti", direction: "asc" }
    ],
    notes: [
      "Přehled smluv Ministerstva financí.",
      "Některá pole mohou být null; hodnoty jsou převzaty bez dopočtu."
    ]
  },
  smlouva_faktura: {
    policy: {
      ...COMMON_POLICY,
      tier: "large",
      maxOffset: 1000,
      unfilteredMaxLimit: 20,
      unfilteredMaxOffset: 0,
      totalRequiresFilter: true
    },
    defaultSort: [
      { field: "cislo_smlouvy", direction: "asc" },
      { field: "cislo_faktury", direction: "asc" }
    ],
    notes: [
      "Vazební tabulka mezi smlouvami a fakturami.",
      "Bez selektivního filtru (eq/in) je povolená jen první stránka do 20 řádků; s ním max offset 1000."
    ]
  }
};

/** Povolené operátory podle datového typu pole. */
export function filterOpsForType(type: FieldType): FilterOp[] {
  switch (type) {
    case "string":
      return ["eq", "neq", "contains", "starts_with", "in", "is_null"];
    case "boolean":
      return ["eq", "neq", "is_null"];
    case "integer":
    case "number":
    case "date":
    case "timestamp":
      return ["eq", "neq", "lt", "lte", "gt", "gte", "in", "is_null"];
  }
}
