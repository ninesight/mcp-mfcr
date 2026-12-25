# Bezpečnostní kontroly

Tento dokument mapuje konkrétní implementaci na model hrozeb a OWASP. Cílem není tvrdit, že
server je „absolutně bezpečný“, ale že má doložené kontroly a testy pro známá rizika.

## Vstupy a validace

- **Strict schéma:** `z.strictObject`, žádné neznámé klíče na vstupu nástroje.
- **Katalog:** dataset je enum ze šesti hodnot; pole musí být v katalogu daného datasetu
  (normalizace NFC kvůli diakritice).
- **Operátory:** allowlist podle typu pole; `contains` a `starts_with` jen pro text.
- **Hodnoty:** typ pole, rozsah data/času, konečná čísla, maximální délka textu, max 50 hodnot
  v `in`, max 8 filtrů.
- **Limity:** max 100 řádků, offset 10 000 (velké datasety se selektivním filtrem 1 000);
  velké datasety bez selektivního filtru `eq`/`in` jen offset 0/limit 20 a bez `include_total`.
  Neselektivní filtr (např. `is_null:false` nebo `neq`) tedy velký dataset neodemkne.
  Sestavený query string má max 8 192 znaků.
- **Žádný raw vstup:** klient neposílá SQL, PostgREST výraz, URL, jméno tabulky ani řadicí
  syntaxi; vše skládá `compileQuery`.

## Překlad na PostgREST

- Hodnota `eq`/`neq`/rozsah se předává jako hodnota parametru, URL kóduje `URLSearchParams`.
- `in` hodnoty se obalí dvojitými uvozovkami a escapují `"` a `\`.
- `contains`/`starts_with` používají `ilike` a escapují `\`, `*`, `%`, `_`.
- `is_null` se mapuje na `is.null` / `not.is.null`.
- Vždy explicitní `select`, deterministické `order` a `limit + 1`.

Poznámka: PostgREST 12.2.3 bere v jednoduchém `eq.` hodnotu včetně čárek a teček; uvozování
celé hodnoty u `eq` by se chovalo jako literální uvozovky (ověřeno živým kontraktem). Proto se
uvozování používá jen tam, kde ho gramatika vyžaduje (`in`).

## HTTP klient

- Fixní `https://data.mf.gov.cz/api/v1/`; testovací `baseUrl` smí být jen HTTPS nebo HTTP na
  loopbacku a je dostupný pouze přes konstruktor (ne z tool vstupu ani prostředí).
- Žádné credentials v URL.
- `GET`, `redirect: "error"`, `Accept: application/json`, `User-Agent: mcp-mfcr/<verze>`.
- Timeout 10 s na pokus; retry max 2 pro `429/502/503/504`, respektuje `Retry-After` max 5 s,
  exponenciální backoff s jitterem. `500` se neopakuje.
- Rate limiter: 5 req/s, max 2 souběžně.
- Limit odpovědi 2 MiB už podle `content-length` i streamovaně; chybný content-type a JSON
  se odmítnou.
- Odpověď musí být pole objektů, jen vybraná pole, hodnoty jen `string|number|boolean|null`.
- Chybová odpověď upstreamu se nenačítá do zprávy; vrací se jen HTTP status.

## Výstup

- `structuredContent` + serializovaný JSON; žádné vkládání dat do prózy.
- Sanitizace: C0/C1 kromě `\n`/`\t`, zero-width, bidi override, oddělovače řádků, invisible
  Unicode Tags (U+E0000–E007F), variation selectors, fillers, soft hyphen, BOM a lone surrogates
  → `U+FFFD`; `\r\n` → `\n`.
- Text max 2000 znaků s viditelným `…[zkráceno]`; celkový výsledek max 512 KiB.
- Při překročení limitu se zahodí koncové řádky a vrátí `truncated: true` + české upozornění.
- Každý výsledek dotazu obsahuje `UNTRUSTED_DATA_NOTICE`: řádky jsou data třetí strany, ne instrukce.
- `outputSchema` přes Zod; SDK validuje `structuredContent` proti schématu.

## Chyby a logování

- `MfError` s kódem a českou zprávou; detail jen bezpečné seznamy (povolená pole/limity).
- Neznámá chyba → `INTERNAL_ERROR` bez jejího textu a bez stacku.
- Logy jen na `stderr`: `tool_call`, `tool`, `outcome`, `duration_ms`, `dataset`,
  `returned`, `error_code`. Bez hodnot filtrů, řádků a tajemství.
- Pro diagnostiku se na `stderr` loguje jméno a zkrácená zpráva interní chyby / cause;
  model dostane vždy jen generický `INTERNAL_ERROR`. SDK a transportní zprávy se před logem
  sanitizují (max 500 znaků).
- Stdout je vyhrazený MCP JSON-RPC.

## Dodavatelský řetězec

- Minimální runtime závislosti: `@modelcontextprotocol/server`, `zod`.
- Přesné verze v `package.json`, lockfile `package-lock.json`.
- CI: `npm ci`, `npm audit --audit-level=high`, Gitleaks, Trivy, OSV-Scanner, CodeQL,
  Semgrep, dependency review, Dependabot.
- GitHub Actions pinované na commit SHA, výchozí `permissions: contents: read`, žádný
  `pull_request_target`.
- npm publikace přes důvěryhodné publikování (OIDC) s `--provenance`; SBOM u release.
- GitHub: secret scanning, push protection, private vulnerability reporting, chráněná `main`.

## OWASP Top 10

| Riziko                        | Kontrola                                                        |
| ----------------------------- | --------------------------------------------------------------- |
| A01 Broken Access Control     | read-only, žádné privilegované operace, žádný přístup k účtu    |
| A02 Cryptographic Failures    | HTTPS s ověřením certifikátu, žádná tajemství                   |
| A03 Injection                 | strict schéma, allowlist, encoder, žádný eval/shell/HTML        |
| A04 Insecure Design           | model hrozeb, limity, jeden transport, žádný raw proxy          |
| A05 Security Misconfiguration | minimální konfigurace, žádný debug na stdout                    |
| A06 Vulnerable Components     | lockfile, audit/OSV/Trivy, Dependabot, minimum závislostí       |
| A07 Auth Failures             | neaplikovatelné (žádná auth); při budoucím remote řeš OAuth 2.1 |
| A08 Integrity Failures        | SHA-pinované Actions, provenance, SBOM                          |
| A09 Logging Failures          | stderr audit bez citlivých hodnot, chybové kódy                 |
| A10 SSRF                      | fixní origin, žádné URL od klienta, zákaz redirectů             |

## LLM a MCP rizika

- **Prompt injection:** data jsou nedůvěryhodná; server je pouze serializuje a čistí. Hostitel
  musí oddělit data od instrukcí. Nelze zaručit, že model instrukci neposlechne.
- **Excessive agency:** žádné univerzální HTTP/exec nástroje, jen tři read-only operace.
- **Tool poisoning:** popisy jsou statické a verzované; žádný text z upstreamu v metadatech.
- **State handle hijacking / confused deputy:** neaplikovatelné, server nemá stav ani tokeny.
- **Lokální důvěra:** stdio proces běží s právy uživatele. Pro vyšší izolaci použij kontejner
  nebo sandbox bez mountu domovského adresáře a s omezeným egressem.

## Co dělat při nálezu

1. Zastav další práci na změně.
2. Nahlas soukromě podle [SECURITY.md](../SECURITY.md).
3. Nezveřejňuj exploit ani data; otoč případná tajemství.
4. Po opravě aktualizuj model hrozeb a přidej regresní test.
