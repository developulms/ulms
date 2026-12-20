export type MetricAggregation = "count" | "sum" | "average" | "minimum" | "maximum" | "distinct_count";
export type MetricVisibility = "tenant_private" | "platform_aggregate_only";
export type MetricLifecycle = "draft" | "active" | "retired";
export type MetricDefinitionInput = {
  metricId: string; version: string; name: string; description: string; domain: string; sourceRef: string;
  aggregation: MetricAggregation; valueField?: string; timeField: string; dimensions: readonly string[];
  defaultWindowDays: number; maxWindowDays: number; freshnessSlaMinutes: number;
  visibility: MetricVisibility; minimumCohortSize: number; lifecycle: MetricLifecycle;
};
export type MetricDefinition = Readonly<Omit<MetricDefinitionInput, "dimensions"> & {
  schemaVersion: 1; dimensions: readonly string[];
}>;
export function createMetricDefinition(input: MetricDefinitionInput): MetricDefinition;
