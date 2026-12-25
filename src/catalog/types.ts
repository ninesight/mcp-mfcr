/**
 * Sdílené typy katalogu. Katalog je jediný zdroj pravdy pro to,
 * která pole a operátory smí model použít.
 */

export const DATASET_NAMES = [
  "faktury",
  "paragraf",
  "penzijni_sporeni",
  "polozka",
  "smlouva",
  "smlouva_faktura"
] as const;

export type DatasetName = (typeof DATASET_NAMES)[number];

export const FILTER_OPS = [
  "eq",
  "neq",
  "lt",
  "lte",
  "gt",
  "gte",
  "in",
  "contains",
  "starts_with",
  "is_null"
] as const;

export type FilterOp = (typeof FILTER_OPS)[number];

export type FieldType = "string" | "integer" | "number" | "boolean" | "date" | "timestamp";

export type SortDirection = "asc" | "desc";

export interface SortSpec {
  field: string;
  direction: SortDirection;
}

/** Jedno pole upstream tabulky, jak ho vidí model. */
export interface CatalogField {
  name: string;
  type: FieldType;
  nullable: boolean;
  filterOps: FilterOp[];
  sortable: boolean;
  description?: string;
}

export type DatasetTier = "small" | "medium" | "large";

/** Limity a výchozí řazení se liší podle nákladnosti datasetu. */
export interface DatasetPolicy {
  tier: DatasetTier;
  defaultLimit: number;
  maxLimit: number;
  maxOffset: number;
  unfilteredMaxLimit: number;
  unfilteredMaxOffset: number;
  totalRequiresFilter: boolean;
  defaultSort: SortSpec[];
}

export interface CatalogDataset {
  name: DatasetName;
  title: string;
  description: string;
  path: string;
  documentationUrl: string;
  policy: DatasetPolicy;
  fields: CatalogField[];
  notes: string[];
}

export interface Catalog {
  apiVersion: string;
  snapshotDate: string;
  sourceUrl: string;
  documentationUrl: string;
  datasets: CatalogDataset[];
}
