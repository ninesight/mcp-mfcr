import { ZodError } from "zod";

import { getDataset } from "../catalog/catalog.js";
import {
  DATASET_NAMES,
  type CatalogDataset,
  type CatalogField,
  type FilterOp,
  type SortSpec
} from "../catalog/types.js";
import { MfError } from "../errors.js";
import { queryInputSchema, type ParsedQueryInput, type QueryInput } from "./schema.js";
import { escapeLikeLiteral, quoteInValue, simpleFilterValue } from "./encode.js";
import { sanitizeText } from "../output/sanitize.js";

export interface CompiledQuery {
  dataset: CatalogDataset["name"];
  path: string;
  params: URLSearchParams;
  headers: Record<string, string>;
  selectedFields: string[];
  requestedLimit: number;
  offset: number;
  includeTotal: boolean;
}

export const MAX_QUERY_STRING_LENGTH = 8192;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?$/;
const NUMERIC_RE = /^-?\d+(?:\.\d+)?$/;

function invalid(message: string, details?: Record<string, unknown>): MfError {
  return new MfError("INVALID_INPUT", message, details);
}

function parseInput(input: QueryInput): ParsedQueryInput {
  try {
    return queryInputSchema.parse(input);
  } catch (error) {
    if (error instanceof ZodError) {
      const issues = error.issues.slice(0, 10).map((issue) => ({
        path: issue.path.join("."),
        message: issue.message
      }));
      throw invalid("Neplatný vstup dotazu.", { issues });
    }
    throw error;
  }
}

function normalizeFieldName(name: string): string {
  return name.normalize("NFC");
}

function fieldFor(dataset: CatalogDataset, rawName: string): CatalogField {
  const name = normalizeFieldName(rawName);
  const field = dataset.fields.find((candidate) => candidate.name === name);
  if (!field) {
    const safeName = sanitizeText(rawName, 60).text;
    throw new MfError("UNKNOWN_FIELD", `Dataset ${dataset.name} nemá pole "${safeName}".`, {
      dataset: dataset.name,
      allowedFields: dataset.fields.map((candidate) => candidate.name)
    });
  }
  return field;
}

function isValidDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year === undefined || month === undefined || day === undefined) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

function isValidTimestamp(value: string): boolean {
  if (!TIMESTAMP_RE.test(value)) return false;
  if (!isValidDate(value.slice(0, 10))) return false;
  const [hour, minute, second] = value.slice(11).split(".")[0]?.split(":").map(Number) ?? [];
  return (
    hour !== undefined &&
    minute !== undefined &&
    second !== undefined &&
    hour >= 0 &&
    hour <= 23 &&
    minute >= 0 &&
    minute <= 59 &&
    second >= 0 &&
    second <= 59
  );
}

function numberValue(value: string | number | boolean): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && NUMERIC_RE.test(value)) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function scalarForField(
  field: CatalogField,
  value: string | number | boolean,
  maxStringLength: number
): string | number | boolean {
  switch (field.type) {
    case "string": {
      if (typeof value !== "string") {
        throw new MfError("INVALID_VALUE", `Pole ${field.name} očekává textovou hodnotu.`);
      }
      if (value.length === 0 || value.length > maxStringLength) {
        throw new MfError(
          "INVALID_VALUE",
          `Textová hodnota pro ${field.name} musí mít 1 až ${maxStringLength} znaků.`
        );
      }
      return value;
    }
    case "integer":
    case "number": {
      const number = numberValue(value);
      if (number === null || (field.type === "integer" && !Number.isInteger(number))) {
        throw new MfError(
          "INVALID_VALUE",
          `Pole ${field.name} očekává ${field.type === "integer" ? "celočíselnou" : "číselnou"} hodnotu.`
        );
      }
      return number;
    }
    case "boolean": {
      if (typeof value !== "boolean") {
        throw new MfError(
          "INVALID_VALUE",
          `Pole ${field.name} očekává logickou hodnotu true/false.`
        );
      }
      return value;
    }
    case "date": {
      if (typeof value !== "string" || !isValidDate(value)) {
        throw new MfError("INVALID_VALUE", `Pole ${field.name} očekává datum ve tvaru YYYY-MM-DD.`);
      }
      return value;
    }
    case "timestamp": {
      if (typeof value !== "string" || !isValidTimestamp(value)) {
        throw new MfError(
          "INVALID_VALUE",
          `Pole ${field.name} očekává časové razítko ve tvaru YYYY-MM-DDTHH:MM:SS.`
        );
      }
      return value;
    }
  }
}

function encodeFilterValue(field: CatalogField, op: FilterOp, value: unknown): string {
  if (op === "is_null") {
    if (typeof value !== "boolean") {
      throw new MfError(
        "INVALID_VALUE",
        `Operátor is_null u ${field.name} očekává true nebo false.`
      );
    }
    return value ? "is.null" : "not.is.null";
  }

  if (op === "in") {
    if (!Array.isArray(value) || value.length === 0) {
      throw new MfError(
        "INVALID_VALUE",
        `Operátor in u ${field.name} očekává neprázdné pole hodnot.`
      );
    }
    const encoded = value.map((item) => {
      if (typeof item !== "string" && typeof item !== "number" && typeof item !== "boolean") {
        throw new MfError(
          "INVALID_VALUE",
          `Operátor in u ${field.name} obsahuje neplatnou hodnotu.`
        );
      }
      const scalar = scalarForField(field, item, 500);
      if (typeof scalar === "string") return quoteInValue(scalar);
      return String(scalar);
    });
    return `in.(${encoded.join(",")})`;
  }

  if (op === "contains" || op === "starts_with") {
    if (typeof value !== "string") {
      throw new MfError("INVALID_VALUE", `Operátor ${op} u ${field.name} očekává text.`);
    }
    const literal = scalarForField(field, value, 200);
    if (typeof literal !== "string") {
      throw new MfError("INVALID_VALUE", `Operátor ${op} u ${field.name} očekává text.`);
    }
    const pattern = escapeLikeLiteral(literal);
    return `ilike.${op === "contains" ? `*${pattern}*` : `${pattern}*`}`;
  }

  if (op === "eq" || op === "neq") {
    if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") {
      throw new MfError("INVALID_VALUE", `Operátor ${op} u ${field.name} očekává jednu hodnotu.`);
    }
    const scalar = scalarForField(field, value, 500);
    return simpleFilterValue(op, scalar);
  }

  if (op === "lt" || op === "lte" || op === "gt" || op === "gte") {
    if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") {
      throw new MfError("INVALID_VALUE", `Operátor ${op} u ${field.name} očekává jednu hodnotu.`);
    }
    const scalar = scalarForField(field, value, 500);
    return simpleFilterValue(op, scalar);
  }

  throw new MfError("UNSUPPORTED_OPERATOR", `Operátor ${String(op)} není podporován.`);
}

function compileSort(dataset: CatalogDataset, requested: ParsedQueryInput["sort"]): string {
  const effective: SortSpec[] = [];
  const seen = new Set<string>();

  for (const item of requested ?? []) {
    const field = fieldFor(dataset, item.field);
    if (!field.sortable) {
      throw new MfError("INVALID_VALUE", `Pole ${field.name} nelze řadit.`);
    }
    if (seen.has(field.name)) {
      throw invalid(`Pole ${field.name} je v řazení uvedeno vícekrát.`);
    }
    seen.add(field.name);
    effective.push({ field: field.name, direction: item.direction });
  }

  for (const fallback of dataset.policy.defaultSort) {
    const fallbackField = fieldFor(dataset, fallback.field);
    if (!fallbackField.sortable) {
      throw new MfError(
        "INVALID_VALUE",
        `Výchozí řazení používá nesortovatelné pole ${fallbackField.name}.`
      );
    }
    if (!seen.has(fallbackField.name)) {
      seen.add(fallbackField.name);
      effective.push({ field: fallbackField.name, direction: fallback.direction });
    }
  }

  return effective.map((sort) => `${sort.field}.${sort.direction}`).join(",");
}

/**
 * Převede strukturovaný vstup na pevně omezený PostgREST dotaz.
 * Nikdy nepřijímá hotový query string a vždy posílá explicitní výběr polí.
 */
export function compileQuery(rawInput: QueryInput): CompiledQuery {
  const input = parseInput(rawInput);
  const dataset = getDataset(input.dataset);
  if (!dataset) {
    throw new MfError("UNKNOWN_DATASET", `Neznámý dataset: ${input.dataset}`, {
      allowedDatasets: [...DATASET_NAMES]
    });
  }

  const selected = input.fields
    ? input.fields.map((name) => fieldFor(dataset, name))
    : dataset.fields;

  const selectedNames = new Set<string>();
  for (const field of selected) {
    if (selectedNames.has(field.name)) {
      throw invalid(`Pole ${field.name} je ve výběru uvedeno vícekrát.`);
    }
    selectedNames.add(field.name);
  }

  const filters = input.filters ?? [];
  const hasSelectiveFilter = filters.some((filter) => filter.op === "eq" || filter.op === "in");
  const policy = dataset.policy;
  // Velký dataset odemkne vyšší limity jen selektivní filtr (eq/in).
  // Triviálně pravdivý filtr typu is_null:false nesmí obejít ochranu proti skenům.
  const restrictedLarge = policy.tier === "large" && !hasSelectiveFilter;

  const allowedLimit = restrictedLarge ? policy.unfilteredMaxLimit : policy.maxLimit;
  const allowedOffset = restrictedLarge ? policy.unfilteredMaxOffset : policy.maxOffset;
  if (input.limit > allowedLimit) {
    throw new MfError(
      "POLICY_LIMIT",
      `Pro dataset ${dataset.name} ${restrictedLarge ? "bez selektivního filtru (eq/in)" : "s selektivním filtrem"} je maximální limit ${allowedLimit}.`,
      { allowedLimit, dataset: dataset.name, selectiveFilterRequired: restrictedLarge }
    );
  }
  if (input.offset > allowedOffset) {
    throw new MfError(
      "POLICY_LIMIT",
      `Pro dataset ${dataset.name} ${restrictedLarge ? "bez selektivního filtru (eq/in)" : "s filtrem"} je maximální offset ${allowedOffset}.`,
      { allowedOffset, dataset: dataset.name, selectiveFilterRequired: restrictedLarge }
    );
  }
  if (input.include_total && restrictedLarge && policy.totalRequiresFilter) {
    throw new MfError(
      "POLICY_LIMIT",
      `Přesný počet řádků datasetu ${dataset.name} lze získat jen se selektivním filtrem (eq/in).`,
      { dataset: dataset.name }
    );
  }

  const params = new URLSearchParams();
  params.set("select", selected.map((field) => field.name).join(","));

  for (const filter of filters) {
    const field = fieldFor(dataset, filter.field);
    if (!field.filterOps.includes(filter.op)) {
      throw new MfError(
        "UNSUPPORTED_OPERATOR",
        `Operátor ${filter.op} není pro pole ${field.name} typu ${field.type} povolen.`,
        { field: field.name, allowedOps: field.filterOps }
      );
    }
    if (filter.op === "in" && !Array.isArray(filter.value)) {
      throw new MfError("INVALID_VALUE", `Operátor in u ${field.name} očekává pole hodnot.`);
    }
    if (filter.op !== "in" && Array.isArray(filter.value)) {
      throw new MfError(
        "INVALID_VALUE",
        `Operátor ${filter.op} u ${field.name} očekává jednu hodnotu.`
      );
    }
    params.append(field.name, encodeFilterValue(field, filter.op, filter.value));
  }

  params.set("order", compileSort(dataset, input.sort));
  params.set("limit", String(input.limit + 1));
  params.set("offset", String(input.offset));

  if (params.toString().length > MAX_QUERY_STRING_LENGTH) {
    throw new MfError(
      "INVALID_VALUE",
      `Sestavený dotaz překročil maximální délku ${MAX_QUERY_STRING_LENGTH} znaků.`
    );
  }

  const headers: Record<string, string> = {};
  if (input.include_total) headers.Prefer = "count=exact";

  return {
    dataset: dataset.name,
    path: dataset.path,
    params,
    headers,
    selectedFields: selected.map((field) => field.name),
    requestedLimit: input.limit,
    offset: input.offset,
    includeTotal: input.include_total
  };
}
