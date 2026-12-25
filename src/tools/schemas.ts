import { z } from "zod";

import "../localization.js";
import { DATASET_NAMES, FILTER_OPS } from "../catalog/types.js";

export const listDatasetsInputSchema = z.strictObject({});

export const listDatasetsOutputSchema = z.strictObject({
  api_version: z.string(),
  snapshot_date: z.string(),
  source_url: z.string(),
  documentation_url: z.string(),
  datasets: z.array(
    z.strictObject({
      name: z.enum(DATASET_NAMES),
      title: z.string(),
      description: z.string(),
      tier: z.enum(["small", "medium", "large"]),
      field_count: z.number().int().nonnegative(),
      documentation_url: z.string()
    })
  )
});

export const describeDatasetInputSchema = z.strictObject({
  dataset: z.enum(DATASET_NAMES)
});

export const describeDatasetOutputSchema = z.strictObject({
  dataset: z.enum(DATASET_NAMES),
  title: z.string(),
  description: z.string(),
  documentation_url: z.string(),
  policy: z.strictObject({
    tier: z.enum(["small", "medium", "large"]),
    default_limit: z.number().int().positive(),
    max_limit: z.number().int().positive(),
    max_offset: z.number().int().nonnegative(),
    unfiltered_max_limit: z.number().int().positive(),
    unfiltered_max_offset: z.number().int().nonnegative(),
    total_requires_filter: z.boolean()
  }),
  default_sort: z.array(
    z.strictObject({
      field: z.string(),
      direction: z.enum(["asc", "desc"])
    })
  ),
  fields: z.array(
    z.strictObject({
      name: z.string(),
      type: z.enum(["string", "integer", "number", "boolean", "date", "timestamp"]),
      nullable: z.boolean(),
      filter_ops: z.array(z.enum(FILTER_OPS)),
      sortable: z.boolean()
    })
  ),
  notes: z.array(z.string())
});

export const fieldValueSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.null()
]);

export const queryDatasetOutputSchema = z.strictObject({
  dataset: z.enum(DATASET_NAMES),
  rows: z.array(z.record(z.string(), fieldValueSchema)),
  returned: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  offset: z.number().int().nonnegative(),
  has_more: z.boolean(),
  total: z.number().int().nonnegative().nullable(),
  truncated: z.boolean(),
  notices: z.array(z.string())
});

export type ListDatasetsOutput = z.infer<typeof listDatasetsOutputSchema>;
export type DescribeDatasetInput = z.infer<typeof describeDatasetInputSchema>;
export type DescribeDatasetOutput = z.infer<typeof describeDatasetOutputSchema>;
export type QueryDatasetOutput = z.infer<typeof queryDatasetOutputSchema>;
