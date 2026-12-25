# 0002 – Tři nástroje, žádné raw OpenAPI jako nástroj

**Stav:** přijato  
**Datum:** 2026-12-25

## Kontext

API má šest datových endpointů a jeden introspekční `GET /`. Nabízí se vytvořit šest wrapperů
nebo nástroj, který vrací celý Swagger dokument. Obojí zvětšuje povrch a kontext modelu.

## Rozhodnutí

- Vystavit tři nástroje: `list_mf_datasets`, `describe_mf_dataset`, `query_mf_dataset`.
- Nástroje odpovídají záměrům, ne REST cestám.
- Raw OpenAPI není nástroj; je dostupné jako statický MCP resource `mfcr://openapi` a jeho
  kompaktní odvozeninu vrací `describe_mf_dataset`.
- Doménové nástroje (např. spojení smlouvy a faktur) přidat až po doloženém workflow.

## Důsledky

- Menší `tools/list`, jeden validační řetězec, snadné přidání pole přes katalog.
- Model musí nejdřív zjistit pole přes `describe_mf_dataset`; chybové zprávy obsahují povolená
  pole a operátory, takže se může opravit.
- Šest tenkých wrapperů by nebylo zakázané, ale muselo by přinést jasnou hodnotu navíc.
