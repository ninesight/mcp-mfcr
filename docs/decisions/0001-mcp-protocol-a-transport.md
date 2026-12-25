# 0001 – MCP 2026-07-28 a stdio pro v1

**Stav:** přijato  
**Datum:** 2026-12-25

## Kontext

Server obaluje veřejné read-only API MF. Cílem je malý povrch, který lze publikovat na GitHub
a npm bez hostingu a bez správy tajemství. Oficiální doporučení pro cloudová API preferuje
remote Streamable HTTP, ale to vyžaduje provoz, monitoring a řešení přístupu.

## Rozhodnutí

- Cílit na MCP revizi **2026-07-28** a oficiální `@modelcontextprotocol/server` 2.6.
- Pro v1 použít **stdio** a distribuovat pinovaný npm balíček.
- Starý 2025 `initialize` handshake odmítnout (`legacy: "reject"`), aby nevznikal legacy
  povrch a nedržely se deprecated funkce.
- Jádro (katalog, query compiler, HTTP klient) držet nezávislé na transportu, aby případný
  remote variant mohl později použít stejné kontroly.

## Důsledky

- Uživatel spouští lokální proces s právy svého účtu; dokumentujeme sandbox/kontejner.
- Žádná autentizace ani session; server je bezstavový.
- Klienti bez podpory 2026-07-28 se nepřipojí. Je to vědomá daň za menší a modernější povrch.
- Remote Streamable HTTP, OAuth, rate limiting na edge a monitoring jsou budoucí projekt,
  ne součást v1.
