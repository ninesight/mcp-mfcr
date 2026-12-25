# TDD evidence – mcp-mfcr 0.1.0

Tento dokument je index důkazů, ne náhrada testů. Commity a příkazy níže byly spuštěny
v lokálním repozitáři při vývoji 2026-12-25.

## Zdroj zadání

- Schválený návrh v konverzaci: tři nástroje, stdio, MCP 2026-07-28, TypeScript, česká
  dokumentace a komentáře, bezpečnostní brány OWASP.
- Design nebyl uložen jako samostatný `*.plan.md`; výchozí tasky vznikly při implementaci.

## Uživatelské cesty

1. Jako uživatel chci zjistit, jaké datové sady MF server nabízí, bez síťového volání.
2. Jako uživatel chci znát pole, typy, operátory a limity datasetu před dotazem.
3. Jako uživatel chci bezpečně filtrovat, řadit a stránkovat data bez psaní raw PostgREST.
4. Jako správce chci, aby server nešel použít jako SSRF proxy, nezneužil limity a nepropil
   data z upstreamu do popisů nástrojů.
5. Jako přispěvatel chci reprodukovatelné testy, security skeny a Czech docs.

## RED/GREEN přehled

| Oblast            | RED důkaz                                                                                                 | GREEN důkaz                                                               | Co garantují testy                                     |
| ----------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------ |
| Katalog           | `npx vitest run test/catalog.test.ts` před implementací: `Cannot find module '../src/catalog/catalog.js'` | `npx vitest run test/catalog.test.ts` → 7/7 (finální)                     | šest datasetů, typy, NFC, politika, generátor          |
| Query compiler    | před implementací: `Cannot find module '../src/errors.js'`                                                | `npx vitest run test/query-compiler.test.ts` → 19/19 (finální)            | strict vstupy, allowlisty, escapování, limity          |
| HTTP klient       | před implementací: `Cannot find module '../src/mf/client.js'`                                             | `npx vitest run test/mf-client.test.ts test/rate-limiter.test.ts` → 13/13 | fixní origin, redirect error, retry, timeout, limity   |
| Výstup            | před implementací: `Cannot find module '../src/output/format.js'`                                         | `npx vitest run test/output.test.ts` → 9/9                                | sanitizace, truncation, byte limit, has_more           |
| Tool service      | před implementací: `Cannot find module '../src/tools/service.js'`                                         | `npx vitest run test/tools.test.ts` → 7/7 (finální)                       | výstupy, schémata, české chyby                         |
| MCP server        | protokolové testy proti sestavené binárce                                                                 | `npx vitest run test/protocol.test.ts` → 8/8                              | discovery, tools/list, volání, resource, legacy reject |
| In-process server | přidáno pro coverage větve                                                                                | `test/server-inprocess.test.ts` → 3/3                                     | tří nástroje, chyba, interní log, logger               |
| HTTP integrace    | lokální HTTP server                                                                                       | `test/http-integration.test.ts` → 7/7                                     | redirect, stream limit, timeout hlaviček i těla, JSON  |
| Drift             | jednotkové testy komparátoru                                                                              | `npm run catalog:drift` → „Živé OpenAPI odpovídá snapshotu.“              | snapshot vs živé OpenAPI                               |

Poznámka k TDD: u serverové MCP vrstvy byl nejdřív ruční smoke (spuštění binárky a
`list_mf_datasets`), teprve poté přibyl protokolový test. Tuto výjimku přiznávám; všechny
následné změny měly test před implementací.

## Finální ověření (před publikací)

```text
$ npm run verify
catalog:check   OK
typecheck       OK
lint            OK
format:check    OK
test:coverage   79 passed (11 souborů)
                Statements 93.00 %, Branches 86.10 %, Functions 94.44 %, Lines 94.42 %
build           OK
security        npm audit 0, gitleaks no leaks, trivy 0 HIGH/CRITICAL
```

```text
$ npm run catalog:drift
Živé OpenAPI odpovídá snapshotu.

$ npm run contract:live
OK eq s čárkou a tečkou v hodnotě
OK eq se závorkami a ampersandem v hodnotě
OK in s uvozovanými hodnotami
OK contains s diakritikou
OK starts_with na číslo faktury
OK rozsah datumu bez totalu
OK přesný počet se selektivním filtrem eq
OK escapované wildcard znaky
OK filtrování pole s diakritikou
Všechny živé kontraktní testy prošly (9).
```

Balíček:

```text
$ npm pack --pack-destination /tmp/mfcr-pack
$ npm install --prefix /tmp/mfcr-smoke /tmp/mfcr-pack/mcp-mfcr-0.1.0.tgz --ignore-scripts
$ node scripts/smoke-installed.mjs /tmp/mfcr-smoke/node_modules/mcp-mfcr/dist/index.js
Package smoke OK: 3 nástroje, 6 datasetů, moderní MCP 2026-07-28.
```

## Znalé mezery

- CodeQL, Semgrep, OSV-Scanner a GitHub Actions nebyly lokálně spuštěny; jejich workflow jsou
  připravené a proběhnou po nahrání do repozitáře s Actions. Lokálně běžely npm audit,
  gitleaks a trivy.
- Živý kontrakt a drift nejsou součástí každého PR kvůli BETA API bez SLA; jsou plánované.
- MCP Inspector je dokumentovaný ruční smoke; protokolové testy používají oficiální klient.
- Prompt injection z textů upstreamu je zmírněná, ne zcela odstranitelná na serveru.
