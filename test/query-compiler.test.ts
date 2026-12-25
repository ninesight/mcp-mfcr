import { describe, expect, it } from "vitest";

import { MfError } from "../src/errors.js";
import { compileQuery } from "../src/query/compile.js";
import { queryInputSchema, type QueryInput } from "../src/query/schema.js";

function compile(input: QueryInput) {
  return compileQuery(input);
}

describe("validace vstupu dotazu", () => {
  it("odmítne neznámé klíče a aplikuje výchozí hodnoty", () => {
    expect(queryInputSchema.safeParse({ dataset: "smlouva", limit: 5 }).success).toBe(true);
    expect(queryInputSchema.safeParse({ dataset: "smlouva", navic: "x" }).success).toBe(false);
    const parsed = queryInputSchema.parse({ dataset: "smlouva" });
    expect(parsed).toMatchObject({ limit: 20, offset: 0, include_total: false });
  });

  it("odmítne příliš mnoho filtrů, řazení a hodnot v in", () => {
    const filters = Array.from({ length: 9 }, () => ({
      field: "castka",
      op: "gte" as const,
      value: 1
    }));
    expect(queryInputSchema.safeParse({ dataset: "smlouva", filters }).success).toBe(false);

    const sort = [
      { field: "castka", direction: "asc" as const },
      { field: "typ_smlouvy", direction: "asc" as const },
      { field: "kod_stavu", direction: "asc" as const }
    ];
    expect(queryInputSchema.safeParse({ dataset: "smlouva", sort }).success).toBe(false);

    const inValues = Array.from({ length: 51 }, (_, index) => index);
    expect(
      queryInputSchema.safeParse({
        dataset: "smlouva",
        filters: [{ field: "castka", op: "in", value: inValues }]
      }).success
    ).toBe(false);
  });
});

describe("sestavení bezpečného dotazu", () => {
  it("sestaví výchozí dotaz s explicitním select, řazením a limit+1", () => {
    const compiled = compile({ dataset: "smlouva", limit: 20, offset: 0, include_total: false });
    expect(compiled.dataset).toBe("smlouva");
    expect(compiled.path).toBe("/smlouva");
    expect(compiled.params.get("select")).toBe(
      "cislo_smlouvy,typ_smlouvy,povaha_smlouvy,nazev_partnera,predmet,popis_smluvniho_typu,castka,kod_stavu,platnost_od,platnost_do,datum_ucinnosti,zverejnit_v_rs"
    );
    expect(compiled.params.get("order")).toBe("cislo_smlouvy.asc,datum_ucinnosti.asc");
    expect(compiled.params.get("limit")).toBe("21");
    expect(compiled.params.get("offset")).toBe("0");
    expect(compiled.headers).toEqual({});
    expect(compiled.requestedLimit).toBe(20);
  });

  it("omezí velký dataset bez filtru na první stránku 20 řádků", () => {
    const compiled = compile({ dataset: "faktury" });
    expect(compiled.params.get("limit")).toBe("21");
    expect(compiled.params.get("offset")).toBe("0");
    expect(() => compile({ dataset: "faktury", limit: 21 })).toThrow(MfError);
    expect(() => compile({ dataset: "faktury", offset: 1 })).toThrow(MfError);
    expect(() => compile({ dataset: "faktury", include_total: true })).toThrow(MfError);

    // Triviálně pravdivý filtr nesmí odemknout vyšší limity velkého datasetu.
    expect(() =>
      compile({
        dataset: "faktury",
        filters: [{ field: "typ_záznamu", op: "is_null", value: false }],
        limit: 21
      })
    ).toThrow(MfError);
    expect(() =>
      compile({
        dataset: "faktury",
        filters: [{ field: "typ_záznamu", op: "neq", value: "x" }],
        include_total: true
      })
    ).toThrow(MfError);
  });

  it("povolí stránkování a přesný počet u velkého datasetu se selektivním filtrem", () => {
    const compiled = compile({
      dataset: "faktury",
      filters: [{ field: "číslo_faktury", op: "eq", value: "2600000621" }],
      limit: 100,
      offset: 1000,
      include_total: true
    });
    expect(compiled.params.get("limit")).toBe("101");
    expect(compiled.headers).toEqual({ Prefer: "count=exact" });
    expect(compiled.params.get("číslo_faktury")).toBe("eq.2600000621");
    expect(() =>
      compile({
        dataset: "faktury",
        filters: [{ field: "číslo_faktury", op: "eq", value: "2600000621" }],
        offset: 1001
      })
    ).toThrow(MfError);
  });

  it("projektuje pouze povolená pole", () => {
    const compiled = compile({
      dataset: "faktury",
      fields: ["číslo_faktury", "částka"]
    });
    expect(compiled.params.get("select")).toBe("číslo_faktury,částka");
    expect(() => compile({ dataset: "faktury", fields: ["neexistuje"] })).toThrow(MfError);
    expect(() =>
      compile({ dataset: "faktury", fields: ["číslo_faktury", "číslo_faktury"] })
    ).toThrow(MfError);
  });

  it("sestaví řazení se stabilními tie-breakery a bez duplicit", () => {
    const compiled = compile({
      dataset: "penzijni_sporeni",
      sort: [{ field: "rok", direction: "desc" }]
    });
    expect(compiled.params.get("order")).toBe("rok.desc,ctvrtleti.asc");
  });

  it("normalizuje jméno pole z NFD do NFC a použije přesný katalogový název", () => {
    const nfd = "částka".normalize("NFD");
    const compiled = compile({
      dataset: "faktury",
      filters: [{ field: nfd, op: "gte", value: 100 }]
    });
    expect(compiled.params.has("částka".normalize("NFC"))).toBe(true);
    expect(compiled.params.get("částka")).toBe("gte.100");
  });
});

describe("encodeování filtrů pro PostgREST", () => {
  it("zachová čárky, tečky a uvozovky v hodnotě eq", () => {
    const compiled = compile({
      dataset: "smlouva",
      filters: [{ field: "nazev_partnera", op: "eq", value: 'Pražská energetika, a.s. "x"' }]
    });
    expect(compiled.params.get("nazev_partnera")).toBe('eq.Pražská energetika, a.s. "x"');
  });

  it("uvozuje a escapuje hodnoty v in", () => {
    const compiled = compile({
      dataset: "smlouva",
      filters: [{ field: "nazev_partnera", op: "in", value: ["a,b", 'c"d', "e\\f"] }]
    });
    expect(compiled.params.get("nazev_partnera")).toBe('in.("a,b","c\\"d","e\\\\f")');
  });

  it("escapuje wildcard znaky v contains a starts_with", () => {
    const contains = compile({
      dataset: "smlouva",
      filters: [{ field: "nazev_partnera", op: "contains", value: "50%*a_b\\c" }]
    });
    expect(contains.params.get("nazev_partnera")).toBe("ilike.*50\\%\\*a\\_b\\\\c*");
    const starts = compile({
      dataset: "smlouva",
      filters: [{ field: "nazev_partnera", op: "starts_with", value: "Praha" }]
    });
    expect(starts.params.get("nazev_partnera")).toBe("ilike.Praha*");
  });

  it("mapuje is_null na is.null a not.is.null", () => {
    const yes = compile({
      dataset: "smlouva",
      filters: [{ field: "predmet", op: "is_null", value: true }]
    });
    const no = compile({
      dataset: "smlouva",
      filters: [{ field: "predmet", op: "is_null", value: false }]
    });
    expect(yes.params.get("predmet")).toBe("is.null");
    expect(no.params.get("predmet")).toBe("not.is.null");
  });

  it("povolí opakované filtry stejného pole", () => {
    const compiled = compile({
      dataset: "smlouva",
      filters: [
        { field: "castka", op: "gte", value: 100 },
        { field: "castka", op: "lte", value: 200 }
      ]
    });
    expect(compiled.params.getAll("castka")).toEqual(["gte.100", "lte.200"]);
  });
});

describe("odmítnutí nebezpečných nebo neplatných vstupů", () => {
  it("odmítne neznámý dataset, pole a nepodporovaný operátor", () => {
    expect(() => compile({ dataset: "tajne" as never })).toThrow(MfError);
    expect(() =>
      compile({ dataset: "smlouva", filters: [{ field: "heslo", op: "eq", value: "x" }] })
    ).toThrow(MfError);
    expect(() =>
      compile({ dataset: "smlouva", filters: [{ field: "castka", op: "contains", value: "1" }] })
    ).toThrow(MfError);
  });

  it("odmítne raw výrazy, URL, neplatné datum a typ hodnoty", () => {
    expect(() =>
      compile({
        dataset: "smlouva",
        filters: [{ field: "castka", op: "eq", value: "eq.1&or=(1,1)" }]
      })
    ).toThrow(MfError);
    expect(() =>
      compile({
        dataset: "smlouva",
        filters: [{ field: "datum_ucinnosti", op: "gte", value: "2024-13-40" }]
      })
    ).toThrow(MfError);
    expect(() =>
      compile({
        dataset: "smlouva",
        filters: [{ field: "zverejnit_v_rs", op: "eq", value: "true" }]
      })
    ).toThrow(MfError);
  });

  it("validuje timestamp, integer, boolean a číselné řetězce", () => {
    const timestamp = compile({
      dataset: "paragraf",
      filters: [
        {
          field: "datum_cas_udrzba_posledni",
          op: "gte",
          value: "2024-01-01T12:30:00"
        }
      ]
    });
    expect(timestamp.params.get("datum_cas_udrzba_posledni")).toBe("gte.2024-01-01T12:30:00");
    expect(() =>
      compile({
        dataset: "paragraf",
        filters: [
          {
            field: "datum_cas_udrzba_posledni",
            op: "gte",
            value: "2024-01-01T25:00:00"
          }
        ]
      })
    ).toThrow(MfError);

    const integer = compile({
      dataset: "paragraf",
      filters: [{ field: "id_level", op: "eq", value: "2" }]
    });
    expect(integer.params.get("id_level")).toBe("eq.2");
    expect(() =>
      compile({
        dataset: "paragraf",
        filters: [{ field: "id_level", op: "eq", value: 2.5 }]
      })
    ).toThrow(MfError);

    const bool = compile({
      dataset: "smlouva",
      filters: [{ field: "zverejnit_v_rs", op: "eq", value: true }]
    });
    expect(bool.params.get("zverejnit_v_rs")).toBe("eq.true");

    const numeric = compile({
      dataset: "smlouva",
      filters: [{ field: "castka", op: "gt", value: "100.5" }]
    });
    expect(numeric.params.get("castka")).toBe("gt.100.5");
    expect(() =>
      compile({
        dataset: "smlouva",
        filters: [{ field: "castka", op: "gt", value: "100x" }]
      })
    ).toThrow(MfError);
  });

  it("odmítne nesprávný tvar hodnoty pro daný operátor a pole", () => {
    expect(() =>
      compile({
        dataset: "smlouva",
        filters: [{ field: "nazev_partnera", op: "eq", value: 123 }]
      })
    ).toThrow(MfError);
    expect(() =>
      compile({
        dataset: "smlouva",
        filters: [{ field: "nazev_partnera", op: "contains", value: 123 }]
      })
    ).toThrow(MfError);
    expect(() =>
      compile({
        dataset: "smlouva",
        filters: [{ field: "predmet", op: "is_null", value: "true" }]
      })
    ).toThrow(MfError);
    expect(() =>
      compile({
        dataset: "smlouva",
        filters: [{ field: "nazev_partnera", op: "in", value: "x" }]
      })
    ).toThrow(MfError);
    expect(() =>
      compile({
        dataset: "smlouva",
        filters: [{ field: "nazev_partnera", op: "eq", value: ["x"] }]
      })
    ).toThrow(MfError);
    expect(() =>
      compile({
        dataset: "smlouva",
        sort: [
          { field: "castka", direction: "asc" },
          { field: "castka", direction: "desc" }
        ]
      })
    ).toThrow(MfError);
  });

  it("odmítne číselný řetězec přetékající na Infinity a příliš dlouhý dotaz", () => {
    expect(() =>
      compile({
        dataset: "smlouva",
        filters: [{ field: "castka", op: "gt", value: "9".repeat(400) }]
      })
    ).toThrow(MfError);

    const longValues = Array.from({ length: 50 }, () => "x".repeat(500));
    const filters = Array.from({ length: 8 }, () => ({
      field: "nazev_partnera",
      op: "in" as const,
      value: longValues
    }));
    expect(() => compile({ dataset: "smlouva", filters })).toThrow(MfError);
  });

  it("odmítne příliš dlouhé texty, prázdné in a neplatné limity", () => {
    expect(() =>
      compile({
        dataset: "smlouva",
        filters: [{ field: "nazev_partnera", op: "contains", value: "x".repeat(201) }]
      })
    ).toThrow(MfError);
    expect(() =>
      compile({
        dataset: "smlouva",
        filters: [{ field: "nazev_partnera", op: "in", value: [] }]
      })
    ).toThrow(MfError);
    expect(() => compile({ dataset: "smlouva", limit: 0 })).toThrow(MfError);
    expect(() => compile({ dataset: "smlouva", limit: 101 })).toThrow(MfError);
    expect(() => compile({ dataset: "smlouva", offset: -1 })).toThrow(MfError);
  });
});
