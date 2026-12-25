import { MfClient } from "../src/mf/client.js";
import { compileQuery } from "../src/query/compile.js";
import type { QueryInput } from "../src/query/schema.js";

interface LiveCase {
  name: string;
  input: QueryInput;
  check: (result: Awaited<ReturnType<MfClient["query"]>>) => void;
}

const cases: LiveCase[] = [
  {
    name: "eq s čárkou a tečkou v hodnotě",
    input: {
      dataset: "smlouva",
      fields: ["cislo_smlouvy", "nazev_partnera"],
      filters: [{ field: "nazev_partnera", op: "eq", value: "Pražská energetika, a.s." }],
      limit: 1
    },
    check: (result) => {
      if (result.rows.length < 1) throw new Error("eq nevrátil očekávaný řádek");
    }
  },
  {
    name: "eq se závorkami a ampersandem v hodnotě",
    input: {
      dataset: "smlouva",
      fields: ["cislo_smlouvy", "nazev_partnera"],
      filters: [{ field: "nazev_partnera", op: "eq", value: "European Investment Bank (EIB)" }],
      limit: 1
    },
    check: (result) => {
      if (result.rows.length < 1) throw new Error("eq se závorkami nevrátil řádek");
    }
  },
  {
    name: "in s uvozovanými hodnotami",
    input: {
      dataset: "smlouva",
      fields: ["cislo_smlouvy"],
      filters: [{ field: "cislo_smlouvy", op: "in", value: ["000000001", "000000002"] }],
      limit: 2
    },
    check: (result) => {
      if (result.rows.length < 1) throw new Error("in nevrátil žádný řádek");
    }
  },
  {
    name: "contains s diakritikou",
    input: {
      dataset: "faktury",
      fields: ["číslo_faktury", "dodavatel_název"],
      filters: [{ field: "dodavatel_název", op: "contains", value: "KYOCERA" }],
      limit: 2
    },
    check: (result) => {
      if (result.rows.length < 1) throw new Error("contains nevrátil žádný řádek");
    }
  },
  {
    name: "starts_with na číslo faktury",
    input: {
      dataset: "faktury",
      fields: ["číslo_faktury"],
      filters: [{ field: "číslo_faktury", op: "starts_with", value: "2600000621" }],
      limit: 2
    },
    check: (result) => {
      if (result.rows.length < 1) throw new Error("starts_with nevrátil žádný řádek");
    }
  },
  {
    name: "rozsah datumu bez totalu",
    input: {
      dataset: "faktury",
      fields: ["číslo_faktury", "datum_vystavení"],
      filters: [
        { field: "datum_vystavení", op: "gte", value: "2026-01-01" },
        { field: "datum_vystavení", op: "lte", value: "2026-03-31" }
      ],
      limit: 3
    },
    check: (result) => {
      if (result.rows.length < 1) throw new Error("rozsah datumu nevrátil řádek");
    }
  },
  {
    name: "přesný počet se selektivním filtrem eq",
    input: {
      dataset: "faktury",
      fields: ["číslo_faktury"],
      filters: [{ field: "číslo_faktury", op: "eq", value: "2600000621" }],
      limit: 2,
      include_total: true
    },
    check: (result) => {
      if (result.total === null || result.total < 1) throw new Error("chybí přesný počet");
    }
  },
  {
    name: "escapované wildcard znaky",
    input: {
      dataset: "smlouva",
      fields: ["cislo_smlouvy"],
      filters: [{ field: "nazev_partnera", op: "contains", value: "50%*a_b\\c" }],
      limit: 1
    },
    check: (result) => {
      // Escapovaný literál se záměrně nemá shodovat s žádným záznamem.
      if (result.rows.length !== 0) {
        throw new Error("escapovaný wildcard literál nečekaně něco našel");
      }
    }
  },
  {
    name: "filtrování pole s diakritikou",
    input: {
      dataset: "faktury",
      fields: ["číslo_faktury", "částka"],
      filters: [{ field: "částka", op: "gte", value: 0 }],
      limit: 1
    },
    check: (result) => {
      if (result.rows.length < 1) throw new Error("filtr částky nevrátil řádek");
    }
  }
];

async function main(): Promise<void> {
  const client = new MfClient();
  let failed = 0;
  for (const item of cases) {
    try {
      const compiled = compileQuery(item.input);
      const result = await client.query(compiled);
      item.check(result);
      console.log(`OK  ${item.name} (${result.rows.length} řádků)`);
    } catch (error) {
      failed += 1;
      console.error(
        `FAIL ${item.name}: ${error instanceof Error ? error.message : "neznámá chyba"}`
      );
    }
  }
  if (failed > 0) {
    console.error(`Živé kontraktní testy selhaly: ${failed} z ${cases.length}.`);
    process.exit(1);
  }
  console.log(`Všechny živé kontraktní testy prošly (${cases.length}).`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "neznámá chyba");
  process.exit(1);
});
