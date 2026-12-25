# Testování

## Příkazy

```bash
npm run typecheck
npm run lint
npm run format:check
npm run test:coverage
npm run build
npm run security
npm run catalog:drift
npm run contract:live
npm run verify            # vše lokálně dostupné bez živé sítě
```

`npm run test:coverage` nejdřív sestaví `dist/`, protože protokolové testy spouštějí skutečnou
binárku přes stdio.

## Vrstvy testů

| Vrstva            | Soubory                                               | Co dokazuje                                                               |
| ----------------- | ----------------------------------------------------- | ------------------------------------------------------------------------- |
| Unit – katalog    | `test/catalog.test.ts`, `test/schema-drift.test.ts`   | šest datasetů, typy, NFC, politika, generátor a drift logika              |
| Unit – překlad    | `test/query-compiler.test.ts`                         | strict vstupy, allowlisty, operátory, escapování, limity, NFD/NFC         |
| Unit – klient     | `test/mf-client.test.ts`, `test/rate-limiter.test.ts` | URL, timeout, retry, content-type, limity, mapování chyb, rychlost        |
| Integrace         | `test/http-integration.test.ts`                       | redirect, timeout, stream limit a neplatný JSON proti lokálnímu serveru   |
| Nástroje          | `test/tools.test.ts`                                  | výstupy, schémata, české chyby, žádný únik interní chyby                  |
| Server in-process | `test/server-inprocess.test.ts`                       | skutečná MCP obsluha tří nástrojů, resource a logging                     |
| Protokol stdio    | `test/protocol.test.ts`                               | binárka, 2026-07-28 discovery, tool list, chyby, legacy reject, čistý tok |
| Build/verze       | `test/version.test.ts`                                | shoda `VERSION` a `package.json`                                          |

## Pokrytí

Globální práh je 80 % (řádky, funkce, větve, statements). Bezpečnostně kritické moduly
(`src/query`, `src/mf`) mají v posledním ověření přes 90 % řádků a statements. Aktuální čísla
jsou v CI logu a v [tdd-evidence.md](tdd-evidence.md).

## Protokolové testy

Testy používají oficiální `@modelcontextprotocol/client` 2.6 s `versionNegotiation: { mode:
{ pin: "2026-07-28" } }`. Spouštějí:

- sestavenou binárku `dist/index.js` – discovery, seznam nástrojů, list/describe, resource,
  odmítnutí neznámého nástroje a starého handshaku;
- testovací stdio server s injektovaným fake klientem – úspěšný dotaz, sanitizace, `has_more`,
  tool errory a odmítnutí neznámých klíčů.

Testovací fake server je jen v `test/fixtures/` a produkční balíček ho neobsahuje. Produkční
binárka nečte žádný env override pro URL.

## Živé kontraktní testy

`npm run contract:live` ověřuje reálné PostgREST chování (eq s čárkou, `in` s uvozovkami,
`contains`, `starts_with`, rozsah datumu + total, escapované wildcardy, diakritika). Posílá
několik malých read-only požadavků s rate limiterem. Není součástí každého PR, protože API
nemá SLA; běží plánovaně nebo ručně.

Drift OpenAPI řeší `npm run catalog:drift`; selhání znamená lidský review snapshotu, ne
automatickou změnu generovaného katalogu. `scripts/live-contract.ts` obsahuje devět bounded
případů včetně eq se závorkami, `in` s uvozovkami, escapovaných wildcardů a selektivního
`include_total`.

## Ruční smoke přes MCP Inspector

Po sestavení lze server otevřít v oficiálním Inspectoru:

```bash
npx -y @modelcontextprotocol/inspector node dist/index.js
```

Zkontroluj `server/discover`, seznam tří nástrojů, jejich popisy a anotace, volání
`list_mf_datasets` a `describe_mf_dataset` bez sítě. Do repozitáře necommituj výstupy
obsahující cizí data ani tokeny.

## TDD evidence

Mapování RED/GREEN kroků, příkazů a výsledků je v [tdd-evidence.md](tdd-evidence.md).
