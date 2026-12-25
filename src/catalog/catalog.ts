import { GENERATED_CATALOG } from "./generated.js";
import type { Catalog, CatalogDataset, DatasetName } from "./types.js";

/** Neměnný katalog datových sad načtený ze snapshotu. */
export const CATALOG: Catalog = GENERATED_CATALOG;

const BY_NAME = new Map<string, CatalogDataset>(
  CATALOG.datasets.map((dataset) => [dataset.name, dataset])
);

export function getDataset(name: string): CatalogDataset | undefined {
  return BY_NAME.get(name);
}

export function requireDataset(name: string): CatalogDataset {
  const dataset = BY_NAME.get(name);
  if (!dataset) throw new Error(`Neznámý dataset: ${name}`);
  return dataset;
}

export function getDatasetNames(): DatasetName[] {
  return CATALOG.datasets.map((dataset) => dataset.name);
}
