import { z } from "zod";

import "../localization.js";
import { DATASET_NAMES, FILTER_OPS } from "../catalog/types.js";

const scalarSchema = z.union([z.string().max(500), z.number().finite(), z.boolean()]);

export const filterInputSchema = z.strictObject({
  field: z.string().min(1).max(100),
  op: z.enum(FILTER_OPS),
  value: z.union([scalarSchema, z.array(scalarSchema).min(1).max(50)])
});

export const sortInputSchema = z.strictObject({
  field: z.string().min(1).max(100),
  direction: z.enum(["asc", "desc"])
});

/**
 * Jediný veřejný vstup dotazu. Žádný raw filtr, URL ani jméno tabulky mimo enum.
 * `z.input` záměrně nechává výchozí hodnoty volitelné pro volající kód.
 */
export const queryInputSchema = z.strictObject({
  dataset: z.enum(DATASET_NAMES),
  filters: z.array(filterInputSchema).max(8).optional(),
  fields: z.array(z.string().min(1).max(100)).min(1).max(50).optional(),
  sort: z.array(sortInputSchema).max(2).optional(),
  limit: z.number().int().min(1).max(100).default(20),
  offset: z.number().int().min(0).max(10_000).default(0),
  include_total: z.boolean().default(false)
});

export type QueryInput = z.input<typeof queryInputSchema>;
export type ParsedQueryInput = z.output<typeof queryInputSchema>;
export type FilterInput = z.input<typeof filterInputSchema>;
export type SortInput = z.input<typeof sortInputSchema>;
