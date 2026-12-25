# Přispívání

Díky, že chceš pomoct. Projekt je malý a bezpečnostně citlivý; proto platí několik jednoduchých
pravidel.

## Vývojové prostředí

- Node.js 22 nebo 24, npm 11.
- `npm ci`
- `npm run verify` před commitem/PR.
- Bezpečnostní skeny: `npm run security` (vyžaduje `gitleaks` a `trivy`).

## TDD a commity

1. Napiš selhávající test (RED) a ověř, že selhává z očekávaného důvodu.
2. Napiš minimální implementaci (GREEN).
3. Refaktoruj při zelených testech.
4. Commit odděluj podle fáze; používej Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`).

Bez nového nebo aktualizovaného testu neměň produkční chování. Výjimkou jsou pouze dokumentační
a konfigurační změny.

## Změny katalogu a API

- Snapshot OpenAPI je `schema/mf-openapi.json`. Po jeho aktualizaci spusť
  `npm run catalog:generate` a zkontroluj diff `src/catalog/generated.ts`.
- Nové pole nebo dataset se do modelu dostane až po review: runtime nikdy nenačítá živé schéma.
- Kurátorská politika (limity, výchozí řazení, poznámky) je v `src/catalog/curation.ts`.
- `npm run catalog:drift` porovná snapshot s živým API; selhání znamená review, ne automatický
  update.
- `npm run contract:live` ověří reálnou PostgREST syntaxi (bounded requesty).

## Bezpečnostní pravidla

- Žádné tajné klíče, tokeny ani osobní data v kódu, testech, logu nebo issue.
- Žádný `eval`, shell, dynamický import, čtení souborů ani síť mimo fixní MF origin.
- Nástroj nesmí přijímat raw PostgREST výraz, URL, SQL ani jméno tabulky mimo katalog.
- Texty z upstreamu ber jako nedůvěryhodná data; nikdy je nevkládej do popisu nástroje.
- Nové závislosti zdůvodni; musí být přesně pinované a projít auditem.
- Dokumentace a komentáře jsou česky; identifikátory, JSON klíče a protokolové termíny anglicky.

## Pull request

- Malý, zaměřený diff; bez nesouvisejících změn.
- Všechny CI kontroly zelené, včetně bezpečnostních.
- Popiš dopad na bezpečnost a aktualizuj `docs/threat-model.md`, pokud se mění hranice důvěry.
- U změny chování nástroje aktualizuj README a `describe_mf_dataset` výstupy.

Zranitelnosti nehlas veřejně – viz [SECURITY.md](SECURITY.md).
