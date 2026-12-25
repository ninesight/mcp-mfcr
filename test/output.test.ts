import { describe, expect, it } from "vitest";

import {
  formatQueryResult,
  MAX_RESULT_BYTES,
  MAX_TEXT_LENGTH,
  UNTRUSTED_DATA_NOTICE
} from "../src/output/format.js";
import { sanitizeText } from "../src/output/sanitize.js";

describe("sanitizace textu z upstreamu", () => {
  it("zachová běžný český text, nové řádky a tabulátory", () => {
    expect(sanitizeText("Pražská energetika, a.s.\nřádek\t2")).toEqual({
      text: "Pražská energetika, a.s.\nřádek\t2",
      truncated: false,
      modified: false
    });
  });

  it("nahradí řídicí, nulové a bidi znaky viditelným znakem", () => {
    expect(sanitizeText("A\u0000B\u0007C\u007FD\u0085E\u202EE").text).toBe(
      "A\uFFFDB\uFFFDC\uFFFDD\uFFFDE\uFFFDE"
    );
    const result = sanitizeText("skryt\u200Bt\u202Et");
    expect(result.modified).toBe(true);
    expect(result.text).not.toContain("\u200B");
    expect(result.text).not.toContain("\u202E");
  });

  it("sjednotí konce řádků", () => {
    const result = sanitizeText("a\r\nb\rc\n");
    expect(result.text).toBe("a\nb\nc\n");
    expect(result.modified).toBe(false);
  });

  it("odstraní invisible Unicode Tags, variation selectors, soft hyphen a lone surrogate", () => {
    const input = `x\u{E0041}\uFE0F\u00AD\u2028\uD800y`;
    const result = sanitizeText(input);
    expect(result.modified).toBe(true);
    expect(result.text).toBe("x\uFFFD\uFFFD\uFFFD\uFFFD\uFFFDy");
    // U+E0041 (tag), U+FE0F (variation selector), U+00AD, U+2028 a lone surrogate.
  });

  it("zkrátí dlouhý text bez rozdělení surrogate páru", () => {
    const result = sanitizeText("😀".repeat(5), 3);
    expect(result.truncated).toBe(true);
    expect(result.text).toBe("😀😀😀…[zkráceno]");
    expect(result.text).not.toContain("\uFFFD");
  });
});

describe("formátování výsledku dotazu", () => {
  it("odřízne limit+1 řádek a správně nastaví has_more", () => {
    const rows = [
      { cislo_smlouvy: "1", castka: 1 },
      { cislo_smlouvy: "2", castka: 2 },
      { cislo_smlouvy: "3", castka: 3 }
    ];
    const result = formatQueryResult({
      dataset: "smlouva",
      rows,
      requestedLimit: 2,
      offset: 0,
      total: 10
    });
    expect(result.rows).toEqual(rows.slice(0, 2));
    expect(result).toMatchObject({
      dataset: "smlouva",
      returned: 2,
      limit: 2,
      offset: 0,
      has_more: true,
      total: 10,
      truncated: false,
      notices: [UNTRUSTED_DATA_NOTICE]
    });
  });

  it("bez dalšího řádku vrátí has_more=false", () => {
    const result = formatQueryResult({
      dataset: "smlouva",
      rows: [{ cislo_smlouvy: "1", castka: 1 }],
      requestedLimit: 2,
      offset: 0,
      total: 1
    });
    expect(result.has_more).toBe(false);
    expect(result.returned).toBe(1);
  });

  it("ošetří texty, označí truncation a přidá česká upozornění", () => {
    const long = "x".repeat(MAX_TEXT_LENGTH + 5);
    const result = formatQueryResult({
      dataset: "smlouva",
      rows: [{ cislo_smlouvy: "1", predmet: `${long}\u202E` }],
      requestedLimit: 20,
      offset: 0,
      total: 1
    });
    expect(result.truncated).toBe(true);
    expect(result.rows[0]?.predmet).toContain("…[zkráceno]");
    expect(result.rows[0]?.predmet).not.toContain("\u202E");
    expect(result.notices.join(" ")).toContain("zkráceny");
    expect(result.notices.join(" ")).toContain("U+FFFD");
  });

  it("dodrží celkový byte limit a sníží počet řádků", () => {
    const rows = Array.from({ length: 100 }, (_, index) => ({
      cislo_smlouvy: String(index),
      castka: index,
      popis: "ě".repeat(MAX_TEXT_LENGTH),
      predmet: "š".repeat(MAX_TEXT_LENGTH),
      nazev_partnera: "č".repeat(MAX_TEXT_LENGTH)
    }));
    const result = formatQueryResult({
      dataset: "smlouva",
      rows,
      requestedLimit: 100,
      offset: 0,
      total: 1000
    });
    expect(result.returned).toBeLessThan(100);
    expect(result.has_more).toBe(true);
    expect(result.truncated).toBe(true);
    expect(Buffer.byteLength(JSON.stringify(result), "utf8")).toBeLessThanOrEqual(
      MAX_RESULT_BYTES + 1024
    );
    expect(result.notices.join(" ")).toContain("limit velikosti");
  });
});
