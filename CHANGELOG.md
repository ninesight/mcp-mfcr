# Changelog

Formát vychází z [Keep a Changelog](https://keepachangelog.com/cs/1.1.0/) a projekt používá
[semantic versioning](https://semver.org/lang/cs/).

## [0.1.0] - 2026-12-25

### Přidáno

- MCP server `mcp-mfcr` pro šest datových sad MF API (read-only, stdio, MCP 2026-07-28).
- Nástroje `list_mf_datasets`, `describe_mf_dataset`, `query_mf_dataset`.
- Generovaný katalog ze snapshotu OpenAPI s kontrolou driftu.
- Bezpečný překlad strukturovaných filtrů na PostgREST parametry.
- Hardened HTTP klient: fixní origin, zákaz redirectů, timeout, retry, rate limit, limity.
- Sanitizace výstupu a limity velikosti.
- Statický resource `mfcr://openapi`.
- Česká dokumentace, model hrozeb, CI a bezpečnostní skeny.
