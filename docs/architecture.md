# Architektura

## Přehled

`mcp-mfcr` je tenká MCP vrstva nad jedním veřejným PostgREST API. Jádro je záměrně oddělené od
MCP protokolu, aby se dalo testovat bez klienta a aby bylo možné později přidat jiný transport
bez přepisování bezpečnostních kontrol.

```
MCP klient (stdio)
  └─ src/server.ts        MCP nástroje, schémata, anotace, resource, logování
       └─ src/tools/      čistá logika nástrojů + Zod schémata + chybový model
            └─ src/query/ validace a překlad na PostgREST parametry
                 └─ src/mf/    hardened HTTP klient, rate limiter, retry
                      └─ https://data.mf.gov.cz/api/v1
            └─ src/output/ sanitizace, limity, formátování výsledku
  └─ src/catalog/         generovaný katalog + kurátorská politika
```

## Moduly

| Modul                      | Odpovědnost                                                | Závisí na         |
| -------------------------- | ---------------------------------------------------------- | ----------------- |
| `src/catalog/types.ts`     | Typy datasetů, polí, operátorů a politiky                  | –                 |
| `src/catalog/curation.ts`  | Ručně schválené limity, výchozí řazení, poznámky           | typy              |
| `src/catalog/generated.ts` | Generovaný katalog ze snapshotu OpenAPI (needituj ručně)   | typy              |
| `src/catalog/catalog.ts`   | Lookup nad katalogem                                       | generated         |
| `src/query/schema.ts`      | Veřejný vstup dotazu (Zod strict)                          | katalog           |
| `src/query/compile.ts`     | Semantická validace a překlad na `URLSearchParams`         | katalog, errors   |
| `src/query/encode.ts`      | Escapování PostgREST literálů                              | –                 |
| `src/mf/client.ts`         | HTTP GET, fixní origin, timeout, limity, validace odpovědi | errors, query     |
| `src/mf/rate-limiter.ts`   | Rychlost a konkurence                                      | –                 |
| `src/output/sanitize.ts`   | Čištění textu a truncation                                 | –                 |
| `src/output/format.ts`     | Lookahead, byte limit, české poznámky                      | sanitize          |
| `src/tools/service.ts`     | Čisté funkce nástrojů                                      | query, mf, output |
| `src/server.ts`            | Registrace MCP nástrojů a resource                         | všechny vrstvy    |
| `src/index.ts`             | Stdio vstup a graceful shutdown                            | server            |

## Tok požadavku

1. Klient pošle `tools/call` s `query_mf_dataset` a argumenty.
2. SDK ověří vstup proti Zod schématu (strict object, limity).
3. `queryDataset` zavolá `compileQuery`, které znovu aplikuje defaulty a semanticky ověří
   dataset, pole, operátor, typ hodnoty a politiku stránkování.
4. `compileQuery` sestaví `select`, filtry, `order`, `limit + 1`, `offset` a případně
   `Prefer: count=exact`.
5. `MfClient` ověří cestu, sestaví URL jen z fixního originu, zavolá `fetch` s `GET`,
   `redirect: "error"` a timeoutem. Požadavek projde rate limiterem.
6. Klient ověří status, content-type, velikost, JSON, pole řádků a primitivní hodnoty.
7. `formatQueryResult` odřízne lookahead, očistí texty, omezí celkový výstup a vrátí
   `structuredContent` + JSON text.
8. Chyby `MfError` se převedou na `isError: true` s kódem a českou zprávou. Neznámé chyby
   dostanou `INTERNAL_ERROR` bez interního textu.

## MCP protokol

Server cílí na **2026-07-28** a používá oficiální `@modelcontextprotocol/server` 2.6:

- bezstavové požadavky s `_meta` obálkou, `server/discover` řeší SDK;
- `tools/list` je deterministický, `listChanged: false`, `ttlMs: 3 600 000`,
  `cacheScope: "public"`;
- výsledky nástrojů mají `structuredContent` a `outputSchema`;
- resource `mfcr://openapi` je statický, `cacheScope: "public"`;
- žádné sessions, sampling, roots, logging, subscriptions ani stavové handle;
- `serveStdio(..., { legacy: "reject" })` odmítne starý `initialize` handshake, takže
  nevzniká legacy povrch;
- stdout je jen JSON-RPC, logy a diagnostika jdou na `stderr`.

## Katalog a drift

- `schema/mf-openapi.json` je snapshot OpenAPI 12.2.3 ze 2026-12-25.
- `scripts/generate-catalog.ts` vytvoří deterministický `src/catalog/generated.ts`.
- `npm run catalog:check` selže, pokud generovaný soubor neodpovídá snapshotu.
- `npm run catalog:drift` porovná snapshot s živým `GET /api/v1`; live se nikdy nepoužívá při
  obsluze nástroje.
- Runtime posílá vždy explicitní `select` jen z katalogu. Nové pole upstreamu se tedy do
  odpovědi nedostane, dokud ho někdo nereviewuje a nevygeneruje.

## Proč tři nástroje

Nástroje reprezentují záměry (objevování, popis, dotaz), nikoli šest REST endpointů. Šest
tenkých wrapperů by zvětšilo kontext a duplikovalo validaci. Raw `GET /` by vrátil velký měnící
se dokument přímo modelu; místo toho je statický resource a kompaktní `describe_mf_dataset`.

Doménový nástroj (např. spojení smlouvy a faktur) může přibýt později, až bude jasný opakovaný
workflow. Viz [rozhodnutí 0002](decisions/0002-tri-nastroje.md).

## Chybový model

- **Protocol error** (`-32602` apod.): neznámý nástroj nebo malformovaný JSON-RPC.
- **Tool error** (`isError: true`): neplatné pole/hodnota, překročený limit, chyba upstreamu.
  Obsahuje `{ "error": { "code", "message", "details?" } }` bez stack trace.
- Kódy: `INVALID_INPUT`, `POLICY_LIMIT`, `UNKNOWN_FIELD`, `UNSUPPORTED_OPERATOR`,
  `INVALID_VALUE`, `UPSTREAM_TIMEOUT`, `UPSTREAM_RATE_LIMITED`, `UPSTREAM_ERROR`,
  `UPSTREAM_INVALID_RESPONSE`, `RESPONSE_TOO_LARGE`, `INTERNAL_ERROR`.

## Co je mimo v1

- Remote Streamable HTTP hosting a OAuth (server je read-only veřejná data, stdio je v1).
- Zápisy, upload, session, stavové handle.
- Dynamické nástroje podle živého OpenAPI.
- MCP Apps / widgety.
