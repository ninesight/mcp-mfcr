import { ZodError } from "zod";

import { CATALOG, getDataset } from "../catalog/catalog.js";
import { MfError } from "../errors.js";
import type { MfClient } from "../mf/client.js";
import { formatQueryResult } from "../output/format.js";
import { compileQuery } from "../query/compile.js";
import type { QueryInput } from "../query/schema.js";
import type {
  DescribeDatasetInput,
  DescribeDatasetOutput,
  ListDatasetsOutput,
  QueryDatasetOutput
} from "./schemas.js";
import { describeDatasetInputSchema } from "./schemas.js";

export function listDatasets(): ListDatasetsOutput {
  return {
    api_version: CATALOG.apiVersion,
    snapshot_date: CATALOG.snapshotDate,
    source_url: CATALOG.sourceUrl,
    documentation_url: CATALOG.documentationUrl,
    datasets: CATALOG.datasets.map((dataset) => ({
      name: dataset.name,
      title: dataset.title,
      description: dataset.description,
      tier: dataset.policy.tier,
      field_count: dataset.fields.length,
      documentation_url: dataset.documentationUrl
    }))
  };
}

export function describeDataset(rawInput: DescribeDatasetInput): DescribeDatasetOutput {
  let input: DescribeDatasetInput;
  try {
    input = describeDatasetInputSchema.parse(rawInput);
  } catch (error) {
    if (error instanceof ZodError) {
      const issues = error.issues.slice(0, 10).map((issue) => ({
        path: issue.path.join("."),
        message: issue.message
      }));
      throw new MfError("INVALID_INPUT", "Neplatný vstup popisu datasetu.", { issues });
    }
    throw error;
  }
  const dataset = getDataset(input.dataset);
  if (!dataset) {
    throw new MfError("UNKNOWN_DATASET", `Neznámý dataset: ${input.dataset}`);
  }
  return {
    dataset: dataset.name,
    title: dataset.title,
    description: dataset.description,
    documentation_url: dataset.documentationUrl,
    policy: {
      tier: dataset.policy.tier,
      default_limit: dataset.policy.defaultLimit,
      max_limit: dataset.policy.maxLimit,
      max_offset: dataset.policy.maxOffset,
      unfiltered_max_limit: dataset.policy.unfilteredMaxLimit,
      unfiltered_max_offset: dataset.policy.unfilteredMaxOffset,
      total_requires_filter: dataset.policy.totalRequiresFilter
    },
    default_sort: dataset.policy.defaultSort.map((sort) => ({ ...sort })),
    fields: dataset.fields.map((field) => ({
      name: field.name,
      type: field.type,
      nullable: field.nullable,
      filter_ops: [...field.filterOps],
      sortable: field.sortable
    })),
    notes: [
      ...dataset.notes,
      "Katalog považuje pole za nullable a sortable; snapshot OpenAPI to nedeklaruje."
    ]
  };
}

/** Provede validovaný dotaz a vrátí už očištěný a omezený výsledek. */
export async function queryDataset(
  input: QueryInput,
  client: Pick<MfClient, "query">
): Promise<QueryDatasetOutput> {
  const compiled = compileQuery(input);
  const response = await client.query(compiled);
  return formatQueryResult({
    dataset: compiled.dataset,
    rows: response.rows,
    requestedLimit: compiled.requestedLimit,
    offset: compiled.offset,
    total: response.total
  });
}
