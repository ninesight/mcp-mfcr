// Tento soubor je generovaný skriptem scripts/generate-catalog.ts. Neupravuj ručně.
import type { Catalog } from "./types.js";

export const GENERATED_CATALOG: Catalog = {
  "apiVersion": "12.2.3",
  "snapshotDate": "2026-12-25",
  "sourceUrl": "https://data.mf.gov.cz/api/v1",
  "documentationUrl": "https://data.mf.gov.cz/api/api-v1.html",
  "datasets": [
    {
      "name": "faktury",
      "title": "Přehled faktur Ministerstva financí",
      "description": "Přehled faktur Ministerstva financí",
      "path": "/faktury",
      "documentationUrl": "https://data.mf.gov.cz/api/api-v1.html",
      "policy": {
        "defaultLimit": 20,
        "maxLimit": 100,
        "maxOffset": 1000,
        "unfilteredMaxLimit": 20,
        "unfilteredMaxOffset": 0,
        "totalRequiresFilter": true,
        "tier": "large",
        "defaultSort": [
          {
            "field": "číslo_faktury",
            "direction": "asc"
          },
          {
            "field": "iri",
            "direction": "asc"
          }
        ]
      },
      "fields": [
        {
          "name": "typ_záznamu",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "iri",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "dodavatel_ičo",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "dodavatel_název",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "typ_dokladu",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "částka",
          "type": "number",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "částka_bez_dph",
          "type": "number",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "částka_v_měně",
          "type": "number",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "měna",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "datum_vystavení",
          "type": "date",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "datum_přijetí",
          "type": "date",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "datum_splatnosti",
          "type": "date",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "datum_úhrady",
          "type": "date",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "částka_k_úhradě",
          "type": "number",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "částka_k_úhradě_v_měně",
          "type": "number",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "účel_platby",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "položka_rozpočtu",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "název_položky_rozpočtu",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "částka_za_položku_rozpočtu",
          "type": "number",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "číslo_faktury",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        }
      ],
      "notes": [
        "Tabulka obsahuje přes milion řádků; bez selektivního filtru (eq/in) je povolená jen první stránka do 20 řádků.",
        "Se selektivním filtrem eq/in je maximální offset 1000 a přesný počet je povolený.",
        "Pole typ_záznamu rozlišuje souhrnné a detailní záznamy.",
        "Částky jsou v měně uvedené v poli měna."
      ]
    },
    {
      "name": "paragraf",
      "title": "Číselník odvětvového třídění státního rozpočtu",
      "description": "Číselník odvětvového třídění státního rozpočtu",
      "path": "/paragraf",
      "documentationUrl": "https://data.mf.gov.cz/api/api-v1.html",
      "policy": {
        "defaultLimit": 20,
        "maxLimit": 100,
        "maxOffset": 10000,
        "unfilteredMaxLimit": 100,
        "unfilteredMaxOffset": 10000,
        "totalRequiresFilter": false,
        "tier": "small",
        "defaultSort": [
          {
            "field": "id",
            "direction": "asc"
          }
        ]
      },
      "fields": [
        {
          "name": "id",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "id_level",
          "type": "integer",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "id_1",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "id_2",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "id_3",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "id_4",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "id_6",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "rozpoctovatelne_priznak",
          "type": "boolean",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "uctovatelne_priznak",
          "type": "boolean",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "text_nazev",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "text_popis",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "text_popis_dlouhy",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "datum_platnosti_od",
          "type": "date",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "datum_platnosti_do",
          "type": "date",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "datum_cas_udrzba_posledni",
          "type": "timestamp",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        }
      ],
      "notes": [
        "Číselník odvětvového třídění státního rozpočtu."
      ]
    },
    {
      "name": "penzijni_sporeni",
      "title": "Penzijní připojištění a doplňkové penzijní spoření",
      "description": "Penzijní připojištění a doplňkové penzijní spoření",
      "path": "/penzijni_sporeni",
      "documentationUrl": "https://data.mf.gov.cz/api/api-v1.html",
      "policy": {
        "defaultLimit": 20,
        "maxLimit": 100,
        "maxOffset": 10000,
        "unfilteredMaxLimit": 100,
        "unfilteredMaxOffset": 10000,
        "totalRequiresFilter": false,
        "tier": "small",
        "defaultSort": [
          {
            "field": "rok",
            "direction": "asc"
          },
          {
            "field": "ctvrtleti",
            "direction": "asc"
          }
        ]
      },
      "fields": [
        {
          "name": "rok",
          "type": "integer",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "ctvrtleti",
          "type": "integer",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "pocet_pp",
          "type": "integer",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "pocet_dps",
          "type": "integer",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "nove_pp",
          "type": "integer",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "nove_dps",
          "type": "integer",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "nove_dps_z_pp",
          "type": "integer",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "se_zamestnavatelem_pp",
          "type": "integer",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "se_zamestnavatelem_dps",
          "type": "integer",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "statni_pp",
          "type": "number",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "statni_dps",
          "type": "number",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "ucastniku_pp",
          "type": "number",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "ucastniku_dps",
          "type": "number",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "prumerny_statni_pp",
          "type": "number",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "prumerny_statni_dps",
          "type": "number",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "prumerny_ucastniku_pp",
          "type": "number",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "prumerny_ucastniku_dps",
          "type": "number",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        }
      ],
      "notes": [
        "Agregované statistiky po čtvrtletích; tabulka má malý počet řádků.",
        "Průměrová pole mohou v datech obsahovat řetězec \"NaN\", zejména pro roky před vznikem DPS."
      ]
    },
    {
      "name": "polozka",
      "title": "Číselník druhového třídění státního rozpočtu",
      "description": "Číselník druhového třídění státního rozpočtu",
      "path": "/polozka",
      "documentationUrl": "https://data.mf.gov.cz/api/api-v1.html",
      "policy": {
        "defaultLimit": 20,
        "maxLimit": 100,
        "maxOffset": 10000,
        "unfilteredMaxLimit": 100,
        "unfilteredMaxOffset": 10000,
        "totalRequiresFilter": false,
        "tier": "small",
        "defaultSort": [
          {
            "field": "id",
            "direction": "asc"
          }
        ]
      },
      "fields": [
        {
          "name": "id",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "id_level",
          "type": "integer",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "id_1",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "id_2",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "id_3",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "id_4",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "rozpoctovatelne_priznak",
          "type": "boolean",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "uctovatelne_priznak",
          "type": "boolean",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "text_nazev",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "text_popis",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "text_popis_dlouhy",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "datum_platnosti_od",
          "type": "date",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "datum_platnosti_do",
          "type": "date",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "datum_cas_udrzba_posledni",
          "type": "timestamp",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        }
      ],
      "notes": [
        "Číselník druhového třídění státního rozpočtu."
      ]
    },
    {
      "name": "smlouva",
      "title": "Přehled smluv Ministerstva financí",
      "description": "Přehled smluv Ministerstva financí",
      "path": "/smlouva",
      "documentationUrl": "https://data.mf.gov.cz/api/api-v1.html",
      "policy": {
        "defaultLimit": 20,
        "maxLimit": 100,
        "maxOffset": 10000,
        "unfilteredMaxLimit": 100,
        "unfilteredMaxOffset": 10000,
        "totalRequiresFilter": false,
        "tier": "medium",
        "defaultSort": [
          {
            "field": "cislo_smlouvy",
            "direction": "asc"
          },
          {
            "field": "datum_ucinnosti",
            "direction": "asc"
          }
        ]
      },
      "fields": [
        {
          "name": "cislo_smlouvy",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "typ_smlouvy",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "povaha_smlouvy",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "nazev_partnera",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "predmet",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "popis_smluvniho_typu",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "castka",
          "type": "number",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "kod_stavu",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "platnost_od",
          "type": "date",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "platnost_do",
          "type": "date",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "datum_ucinnosti",
          "type": "date",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "zverejnit_v_rs",
          "type": "boolean",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "is_null"
          ],
          "sortable": true
        }
      ],
      "notes": [
        "Přehled smluv Ministerstva financí.",
        "Některá pole mohou být null; hodnoty jsou převzaty bez dopočtu."
      ]
    },
    {
      "name": "smlouva_faktura",
      "title": "Vazba smluv a faktur Ministerstva financí",
      "description": "Vazba smluv a faktur Ministerstva financí",
      "path": "/smlouva_faktura",
      "documentationUrl": "https://data.mf.gov.cz/api/api-v1.html",
      "policy": {
        "defaultLimit": 20,
        "maxLimit": 100,
        "maxOffset": 1000,
        "unfilteredMaxLimit": 20,
        "unfilteredMaxOffset": 0,
        "totalRequiresFilter": true,
        "tier": "large",
        "defaultSort": [
          {
            "field": "cislo_smlouvy",
            "direction": "asc"
          },
          {
            "field": "cislo_faktury",
            "direction": "asc"
          }
        ]
      },
      "fields": [
        {
          "name": "cislo_smlouvy",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "cislo_faktury",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "castka",
          "type": "number",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "lt",
            "lte",
            "gt",
            "gte",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "mena",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "stav_faktury",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "cstredisko_cislo",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        },
        {
          "name": "cstredisko_nazev",
          "type": "string",
          "nullable": true,
          "filterOps": [
            "eq",
            "neq",
            "contains",
            "starts_with",
            "in",
            "is_null"
          ],
          "sortable": true
        }
      ],
      "notes": [
        "Vazební tabulka mezi smlouvami a fakturami.",
        "Bez selektivního filtru (eq/in) je povolená jen první stránka do 20 řádků; s ním max offset 1000."
      ]
    }
  ]
};
