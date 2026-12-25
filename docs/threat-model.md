# Model hrozeb

**Datum:** 2026-12-25  
**Verze:** 1.0  
**Klasifikace:** Standard  
**MCP revize:** 2026-07-28  
**Transport:** stdio (lokální proces)

## 1. Účel a aktiva

Server dává modelu read-only přístup k veřejným datům MF ČR. Chráníme:

- **A1 počítač uživatele** – proces běží s jeho právy; nesmí číst domov, SSH klíče, prostředí
  ani spouštět příkazy.
- **A2 integritu dotazů** – model nesmí obejít filtry, limity nebo katalog.
- **A3 dostupnost upstreamu** – žádné zahlcení, hluboké skeny, obří odpovědi.
- **A4 data a soukromí** – žádné telemetrické odesílání, žádné hodnoty filtrů v logu.
- **A5 dodavatelský řetězec** – uživatel musí mít jistotu, jaký kód a závislosti spouští.

## 2. Hranice důvěry

- **Klient/model → server:** vstupy nástrojů jsou nedůvěryhodné. Model může být ovlivněn
  prompt injection z jiných nástrojů nebo z dat.
- **Server → upstream API:** odpověď je cizí text; může obsahovat chybná data, obří pole,
  neočekávaná pole nebo prompt injection. HTTP je veřejné, bez autentizace.
- **GitHub Actions / npm → uživatel:** kód a závislosti jsou supply-chain hranice.
- **Lokální proces → OS:** stdio server dědí práva uživatele; protokol sám neizoluje.

## 3. Předpoklady

- Upstream je důvěryhodný jen jako _zdroj dat_, ne jako instrukce pro model.
- Uživatel instaluje pinovanou verzi z npm nebo z tohoto repozitáře.
- Klient podporuje MCP 2026-07-28; starý handshake server odmítne.
- Žádné tajnosti nejsou potřeba, protože API i data jsou veřejná.

## 4. Hrozby a mitigace

| ID  | Hrozba                        | Dopad                          | Mitigace                                                                                                                                                                         | Zbytkové riziko                                                                    |
| --- | ----------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| T1  | SSRF / otevřený proxy         | přístup na interní sítě        | fixní origin, žádné URL od klienta, `redirect: "error"`, kontrola cesty                                                                                                          | podvržení DNS pro `data.mf.gov.cz`                                                 |
| T2  | Injection do PostgREST dotazu | obejití filtrů, chybný dotaz   | allowlist pole/operátor, typová validace, vlastní encoder, URLSearchParams                                                                                                       | chyba encoderu; krytá unit a live kontrakt testy                                   |
| T3  | Prompt injection z textů      | model splní instrukce v datech | JSON-only výstup, náhrada řídicích/bidi/Unicode Tags/variation selectorů, statické popisy, in-band upozornění na data třetí strany                                               | model může instrukce poslechnout                                                   |
| T4  | Tool poisoning / rug pull     | změna chování po schválení     | statický katalog, deterministický `tools/list`, `listChanged: false`, verzovaný balíček                                                                                          | kompromitovaný release nebo účet                                                   |
| T5  | Přílišná pravomoc             | čtení souborů, shell, zápis    | jen GET; žádný FS/env/shell/eval; bezstavové nástroje                                                                                                                            | práva stdio procesu (řeš sandboxem)                                                |
| T6  | Vyčerpání zdrojů              | zámek nebo pomalé API          | max 100 řádků, 8 filtrů, 50 hodnot v `in`, timeout 10 s + celkový 20 s, 2 retry, 5 req/s, 2 MiB/512 KiB limity; velký dataset odemkne jen selektivní `eq`/`in` (offset max 1000) | per-connection limiter resetuje při novém připojení; útok z mnoha procesů najednou |
| T7  | Únik tajemství                | token v logu                   | žádné tokeny; log bez hodnot filtrů a těl odpovědí                                                                                                                               | tajemství v konfiguraci klienta                                                    |
| T8  | Dodavatelský řetězec          | kompromitovaná závislost       | lockfile, přesné verze, `npm ci`, audit, OSV, CodeQL, Semgrep, Trivy, provenance, SBOM                                                                                           | nultý den v závislosti                                                             |
| T9  | DoS odpovědí upstreamu        | pád nebo obří výstup           | content-length/stream limit, JSON validace, truncation s příznakem                                                                                                               | upstream vrátí validní ale obří data                                               |
| T10 | Chybný error handling         | únik interních detailů         | mapování na `MfError`, generický `INTERNAL_ERROR`, bez stacku a těla chyby                                                                                                       | neznámá chyba v SDK                                                                |

## 5. MCP-specifická analýza

| Téma                     | Stav                                                               |
| ------------------------ | ------------------------------------------------------------------ |
| OAuth / confused deputy  | Neaplikovatelné – server nevydává ani nepřijímá tokeny.            |
| Token passthrough        | Neaplikovatelné – žádné tokeny.                                    |
| Stav / session / handle  | Bezstavové; MCP 2026-07-28 nemá sessions. Handle se nepoužívají.   |
| Roots, Sampling, Logging | Nepoužíváme; deprecated v nových serverech.                        |
| Tool poisoning           | Statické popisy, žádný dynamický text.                             |
| Prompt injection         | Zmírněno strukturou a sanitizací; nelze plně odstranit na serveru. |
| Neoprávněný klient       | stdio bez listeneru; přístup má pouze rodičovský proces.           |

## 6. Mimo rozsah

- Kompromitovaný počítač uživatele nebo škodlivý MCP klient.
- Útok na upstream API nebo jeho infrastrukturu.
- Fyzický přístup a cílené útoky na úrovni státu.
- Správnost a aktuálnost dat MF; server je pouze přeposílá a dokumentuje jejich původ.

## 7. Revize

Model hrozeb přehodnoť při:

- změně transportu (zejména remote Streamable HTTP),
- přidání autentizace, zápisu, stavu nebo nového upstream originu,
- nové MCP revizi nebo SDK s breaking changes,
- bezpečnostním incidentu nebo nálezu s vysokou závažností.
