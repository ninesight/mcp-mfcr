# 0003 – Katalog ze snapshotu a explicitní select

**Stav:** přijato  
**Datum:** 2026-12-25

## Kontext

Upstream OpenAPI se může změnit bez upozornění. Kdyby server načítal živé schéma při každém
startu nebo posílal `select=*`, nové pole by se okamžitě dostalo do kontextu modelu bez review.

## Rozhodnutí

- Držet snapshot `schema/mf-openapi.json` v repozitáři a generovat z něj katalog.
- Runtime nikdy nestahuje OpenAPI.
- Vždy posílat explicitní `select` složený z katalogových polí.
- Drift řešit v CI (`catalog:drift`) a živý kontrakt zvlášť (`contract:live`).

## Důsledky

- Nové pole se do modelu dostane až po review a vydání nové verze.
- Odstranění pole nebo změna typu vyvolá CI chybu a je potřeba aktualizovat katalog/politiku.
- Katalog je deterministický, generovaný soubor lze kontrolovat v diffu.
