const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const METRICS = new Set(["overdue_receivable_minor", "failed_payment_rate", "pending_refund_count", "reconciliation_exception_count"]);
type FinancialMetric = "overdue_receivable_minor" | "failed_payment_rate" | "pending_refund_count" | "reconciliation_exception_count";
type MetricUnit = "minor_currency_units" | "ratio" | "count";
interface FinancialObservation {
  readonly metric: FinancialMetric;
  readonly sourceMetricId: string;
  readonly value: number;
  readonly unit: MetricUnit;
  readonly currency?: string;
  readonly windowStart: string;
  readonly windowEnd: string;
  readonly observedAt: string;
  readonly sampleCount: number;
}
interface FinancialThresholds {
  readonly warning: number;
  readonly critical: number;
  readonly minimumSamples: number;
}
interface FinancialEvaluationInput {
  readonly observation: FinancialObservation;
  readonly thresholds: FinancialThresholds;
  readonly freshnessSeconds?: number;
}
const expectedUnit: Readonly<Record<FinancialMetric, MetricUnit>> = Object.freeze({
  overdue_receivable_minor: "minor_currency_units",
  failed_payment_rate: "ratio",
  pending_refund_count: "count",
  reconciliation_exception_count: "count"
});
function isRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function isTimestamp(value: unknown): value is string {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) return false;
  try { return new Date(value).toISOString() === value; } catch { return false; }
}
function isSafeCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= 1_000_000_000_000_000;
}
function invalid(): never {
  throw new TypeError("Financial operations observation or thresholds are invalid.");
}

/**
 * Evaluates one already-aggregated, source-attributed financial operations metric.
 * This pure policy neither reads financial records nor posts, approves or mutates money.
 */
export function evaluateFinancialOperationsMetric(input: FinancialEvaluationInput, now: Date = new Date()) {
  if (!isRecord(input) || !isRecord(input.observation) || !isRecord(input.thresholds) ||
      !(now instanceof Date) || !Number.isFinite(now.getTime())) invalid();
  const observation = input.observation;
  const thresholds = input.thresholds;
  const metric = observation.metric as FinancialMetric;
  if (typeof metric !== "string" || !METRICS.has(metric) ||
      typeof observation.sourceMetricId !== "string" || !ID.test(observation.sourceMetricId) ||
      observation.unit !== expectedUnit[metric] ||
      (metric === "failed_payment_rate"
        ? typeof observation.value !== "number" || !Number.isFinite(observation.value) || observation.value < 0 || observation.value > 1
        : !isSafeCount(observation.value)) ||
      (metric === "overdue_receivable_minor" && (typeof observation.currency !== "string" || !/^[A-Z]{3}$/.test(observation.currency))) ||
      (metric !== "overdue_receivable_minor" && observation.currency !== undefined) ||
      !isTimestamp(observation.windowStart) || !isTimestamp(observation.windowEnd) ||
      !isTimestamp(observation.observedAt) ||
      !Number.isSafeInteger(observation.sampleCount) || (observation.sampleCount as number) < 1 || (observation.sampleCount as number) > 1_000_000 ||
      typeof thresholds.warning !== "number" || !Number.isFinite(thresholds.warning) || thresholds.warning < 0 ||
      typeof thresholds.critical !== "number" || !Number.isFinite(thresholds.critical) || thresholds.critical <= thresholds.warning ||
      !Number.isSafeInteger(thresholds.minimumSamples) || thresholds.minimumSamples < 1 || thresholds.minimumSamples > 1_000_000 ||
      (input.freshnessSeconds !== undefined && (!Number.isSafeInteger(input.freshnessSeconds) || input.freshnessSeconds < 30 || input.freshnessSeconds > 86_400))) invalid();
  if (metric === "failed_payment_rate" && thresholds.critical > 1) invalid();
  if (metric !== "failed_payment_rate" && (!Number.isSafeInteger(thresholds.warning) || !Number.isSafeInteger(thresholds.critical))) invalid();

  const start = Date.parse(observation.windowStart as string);
  const end = Date.parse(observation.windowEnd as string);
  const observed = Date.parse(observation.observedAt as string);
  const current = now.getTime();
  if (end <= start || end - start < 60_000 || end - start > 86_400_000 ||
      end > current + 300_000 || observed < end || observed > current + 300_000) invalid();

  let status: "healthy" | "warning" | "critical" | "unknown" = "healthy";
  let reason = "WITHIN_THRESHOLD";
  if (current - observed > (input.freshnessSeconds ?? 300) * 1000) {
    status = "unknown";
    reason = "METRIC_STALE";
  } else if ((observation.sampleCount as number) < (thresholds.minimumSamples as number)) {
    status = "unknown";
    reason = "INSUFFICIENT_SAMPLE_SIZE";
  } else if ((observation.value as number) >= (thresholds.critical as number)) {
    status = "critical";
    reason = "CRITICAL_THRESHOLD_EXCEEDED";
  } else if ((observation.value as number) >= (thresholds.warning as number)) {
    status = "warning";
    reason = "WARNING_THRESHOLD_EXCEEDED";
  }

  return Object.freeze({
    schemaVersion: 1,
    status,
    reason,
    metric,
    sourceMetricId: observation.sourceMetricId as string,
    value: observation.value as number,
    unit: observation.unit as MetricUnit,
    ...(observation.currency === undefined ? {} : { currency: observation.currency as string }),
    sampleCount: observation.sampleCount as number,
    windowStart: observation.windowStart as string,
    windowEnd: observation.windowEnd as string,
    observedAt: observation.observedAt as string,
    thresholds: Object.freeze({
      warning: thresholds.warning as number,
      critical: thresholds.critical as number,
      minimumSamples: thresholds.minimumSamples as number
    })
  });
}
