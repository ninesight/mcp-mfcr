# Bezpečnostní politika

## Podporované verze

Bezpečnostní opravy dostává nejnovější verze `0.1.x`. Starší verze mohou být podporované jen
do vydání opravné verze; konkrétní stav vždy uvede GitHub Release.

| Verze | Podporováno |
| ----- | ----------- |
| 0.1.x | ano         |

## Hlášení zranitelnosti

Prosím **nenahlašuj zranitelnost veřejným issue**. Použij **GitHub Private Vulnerability
Reporting** v tomto repozitáři (Security → Advisories → Report a vulnerability).

Uveď:

- verzi serveru (`0.1.0`) a verzi MCP klienta,
- minimální reprodukci nebo podezřelý vstup,
- očekávané a skutečné chování,
- dopad (např. SSRF, únik dat, obejití limitu, injection do upstream dotazu),
- případný návrh opravy.

Nepřikládej skutečná tajemství, osobní data ani obsah cizích účtů. Odpověď obvykle do 7 dnů.
Po potvrzení opravy budeme koordinovat zveřejnění.

## Bezpečnostní vlastnosti

- Server je read-only; používá pouze `GET` na fixní `https://data.mf.gov.cz/api/v1`.
- Nečte soubory uživatele, proměnné prostředí ani nepřijímá URL od klienta.
- Nepoužívá tokeny, OAuth ani session; MCP je bezstavové (revize 2026-07-28).
- Všechny vstupy nástrojů validuje strict schématy, allowlistem polí/operátorů a limitem.
- PostgREST literály skládá vlastní encoder; raw výrazy nejsou součástí API nástrojů.
- Výstupy čistí od řídicích a bidi znaků, omezuje délku a celkovou velikost.
- Loguje jen na `stderr`, bez hodnot filtrů a těl odpovědí.
- CI používá lockfile, SHA-pinované Actions, CodeQL, Semgrep, Gitleaks, OSV, Trivy, SBOM
  a npm provenance (viz `.github/workflows`).

## Rozsah a zbytková rizika

Mimo rozsah je kompromitovaný počítač uživatele, útok na upstream API a **prompt injection**,
kterou model následuje jako instrukci. Server prompt injection pouze zmírňuje: vrací data jako
JSON, sanitizuje znaky a nedává text upstreamu do popisů nástrojů. Konečné rozhodnutí je na
hostiteli/modelu.

Stdio server běží se stejnými právy jako klient. Nedoporučujeme mu dávat přístup k domovskému
adresáři; pro rizikové prostředí použij kontejner nebo sandbox bez zbytečných mountů.

Podrobný model hrozeb: [docs/threat-model.md](docs/threat-model.md).
