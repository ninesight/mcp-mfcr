# Vydání

## Předpoklady

- Zelené CI na `main`.
- Zelené bezpečnostní kontroly (žádné HIGH/CRITICAL).
- Aktualizovaný `CHANGELOG.md` a verze v `package.json` + `src/version.ts` (test hlídá shodu).
- Čistý klon projde `npm ci && npm run verify`.
- GitHub: chráněná `main`, Dependabot, secret scanning, private vulnerability reporting.
- npm: účet vlastníka balíčku a nastavené **Trusted Publishing** pro tento GitHub repozitář
  a workflow `.github/workflows/release.yml`.

## Verzování

Semantic versioning. Tag musí být `v<verze>` (např. `v0.1.0`) a odpovídat `package.json`.
Breaking změna tool schématu = major (nebo 0.x minor před 1.0). Nové pole datasetu není breaking,
protože server posílá explicitní `select` a katalog se reviewuje.

## Postup

1. Aktualizuj verzi v `package.json` a `src/version.ts`, doplň `CHANGELOG.md`.
2. Commit `chore(release): vX.Y.Z`.
3. Vytvoř a podepiš tag (např. `git tag -s vX.Y.Z -m "vX.Y.Z"`), pushni větev i tag.
4. Workflow `release.yml` znovu spustí kontrolu, sestaví balíček, SBOM a vydá GitHub Release.
5. npm publish proběhne přes OIDC (`id-token: write`) s `--provenance`; dlouhodobý
   `NPM_TOKEN` nepoužívej, pokud to nejde jinak (pak jen jako repo secret s minimálním
   oprávněním).
6. Ověř čistou instalaci:

```bash
mkdir /tmp/mcp-mfcr-clean && cd /tmp/mcp-mfcr-clean
npx -y mcp-mfcr@X.Y.Z
```

V čistém prostředí ověř `server/discover`, `tools/list`, `list_mf_datasets` a jeden malý
`query_mf_dataset` (např. `penzijni_sporeni`, limit 1). Následně zkontroluj, že se v logu
neobjevila hodnota filtru ani tajemství.

7. Otevři GitHub Release, zkontroluj SBOM a checksumy, případně doplň poznámky k datům.

## Co release workflow dělá

- checkout přesně tagu, `npm ci`, catalog check, typecheck, lint, format check, testy s coverage
  a build (lokální `npm run verify` navíc spouští security skript; bezpečnostní joby jsou
  v `security.yml`),
- `npm pack` a instalace tarballu do čistého adresáře + smoke přes stdio,
- SBOM (CycloneDX) a checksumy jako artefakty,
- publikace na npm s OIDC trusted publishing a `--provenance`,
- GitHub Release s vygenerovanými poznámkami a artefakty.

Před prvním během release workflow musí `package.json` obsahovat `repository.url` přesně
odpovídající cílovému GitHub repozitáři; workflow to kontroluje a bez něj záměrně selže.

## Rollback

- npm verzi nelze přepsat; publikuj opravnou verzi (`X.Y.Z+1`) a označ předchozí jako
  deprecated, pokud je nutné.
- GitHub Release nech jako historii; přidej bezpečnostní advisory a odkaz na opravu.
- Při podezření na kompromitaci: zneplatni tokeny, zkontroluj SBOM a závislosti, publikuj
  advisory.

## Bezpečnostní poznámky k vydání

- Nikdy necommituj `.npmrc` s tokenem, `.env`, klíče ani výstupy z živého API.
- GitHub Actions pinuj na SHA; Dependabot je aktualizuje.
- Nepoužívej `pull_request_target` ani `write-all` permissions.
- Před publikací zkontroluj, že `npm pack --dry-run` neobsahuje `test/`, `scripts/`, `.git`
  ani lokální soubory.
