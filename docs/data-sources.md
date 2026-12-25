# Datové zdroje

## Upstream API

- **Poskytovatel:** Ministerstvo financí ČR, Portál otevřených dat.
- **Dokumentace:** <https://data.mf.gov.cz/api/api-v1.html> (REST API datových sad, BETA).
- **OpenAPI:** <https://data.mf.gov.cz/api/v1> (Swagger 2.0, verze 12.2.3 ke dni 2026-12-25).
- **Charakter:** veřejné, bez autentizace, jen `GET`; PostgREST 12.2.3.
- **SLA:** žádné; API je poskytované best-effort. Server proto volá ohleduplně (rate limit,
  timeout, žádné hluboké skeny bez filtru).

## Datové sady

| Dataset            | Popis                                              | Počet řádků¹ | Kategorie |
| ------------------ | -------------------------------------------------- | -----------: | --------- |
| `smlouva`          | Přehled smluv Ministerstva financí                 |       34 292 | medium    |
| `faktury`          | Přehled faktur Ministerstva financí                |    1 271 087 | large     |
| `smlouva_faktura`  | Vazba smluv a faktur                               |      323 703 | large     |
| `paragraf`         | Číselník odvětvového třídění státního rozpočtu     |        4 128 | small     |
| `polozka`          | Číselník druhového třídění státního rozpočtu       |          840 | small     |
| `penzijni_sporeni` | Penzijní připojištění a doplňkové penzijní spoření |           62 | small     |

¹ Orientační počet z `HEAD` + `Content-Range` dne 2026-12-25. Počty se mění.

## Zvláštnosti dat

- **Diakritika v názvech polí:** `faktury` obsahuje pole jako `částka`, `měna`, `číslo_faktury`.
  Server normalizuje jména polí na NFC. V odpovědi jsou přesné názvy z API.
- **`"NaN"` v průměrech:** `penzijni_sporeni` může v průměrových polích vracet řetězec `"NaN"`
  (např. pro roky před vznikem DPS). Server hodnotu nemění; výstupní schéma povoluje string.
- **Duplicity řádků:** upstream může vracet více řádků se stejnými hodnotami (např. opakované
  číslo faktury). Server je nededuplikuje, protože data přebírá věrně.
- **Velké tabulky:** `faktury` a `smlouva_faktura` mají policy `large`: bez selektivního filtru
  `eq`/`in` jen první stránka do 20 řádků, offset 0 a bez `include_total`. Se selektivním
  filtrem je max offset 1 000 a přesný počet povolený. Neselektivní filtr (např. `is_null`
  nebo `neq`) velký dataset neodemkne.
- **Chybějící hodnoty:** pole jsou obecně nullable; `null` se vrací jako `null`.
- **Pole s diakritikou v JSON klíčích:** klient musí používat přesné názvy; popis získá
  `describe_mf_dataset`.

## Aktualizace katalogu

1. Stáhni nový OpenAPI dokument do `schema/mf-openapi.json`.
2. `npm run catalog:generate`.
3. Zkontroluj diff `src/catalog/generated.ts` a případně uprav `src/catalog/curation.ts`.
4. `npm run catalog:check` a `npm run test:coverage`.
5. `npm run catalog:drift` (živé srovnání) a `npm run contract:live`.
6. Review a commit; runtime se mění až s novým vydáním.

## Licence a atribuce

Data poskytuje MF ČR jako otevřená data; podmínky použití a případnou atribuci najdeš na
portálu <https://data.mf.gov.cz/>. Tento projekt data nevlastní a neručí za jejich správnost.
Kód projektu je MIT.
