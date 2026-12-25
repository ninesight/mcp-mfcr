import type { FilterOp } from "../catalog/types.js";

/**
 * Encodéry PostgREST literálů. Sem patří veškerá práce s cizí syntaxí;
 * zbytek aplikace skládá jen už zkontrolované dvojice pole/operátor.
 *
 * DŮLEŽITÉ: hodnoty top-level eq/neq/rozsah se záměrně neuvozují. PostgREST
 * 12.2.3 bere uvozovky u těchto operátorů jako literální znak (ověřeno živým
 * kontraktem). Pokud by někdy přibyl `or=`/`and=` výraz, hodnoty v něm MUSÍ
 * být uvozované a escapované stejně jako v `in`.
 */

/** Escapování hodnoty uvnitř dvojitých uvozovek pro `in.(...)`. */
export function quoteInValue(value: string): string {
  return `"${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;
}

/**
 * Escapování literálu pro `ilike`. Hvězdička je v PostgRESTu alias pro `%`,
 * proto se escapují všechny wildcard znaky včetně procenta a podtržítka.
 */
export function escapeLikeLiteral(value: string): string {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll("*", "\\*")
    .replaceAll("%", "\\%")
    .replaceAll("_", "\\_");
}

/** Sestaví hodnotu parametru pro jednoduchý operátor, např. `eq.hodnota`. */
export function simpleFilterValue(op: FilterOp, value: string | number | boolean): string {
  return `${op}.${String(value)}`;
}
