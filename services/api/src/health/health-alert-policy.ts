const IDENTIFIER = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+){0,7}$/;
const METRICS = new Set([
  "dependency_unavailable",
  "request_error_rate",
  "http_p95_latency_ms",
  "worker_queue_lag_ms",
  "outbox_backlog_count",
  "mongo_selection_failure_rate"
]);
const COMPARATORS = new Set(["greater_than", "greater_than_or_equal", "less_than", "less_than_or_equal"]);
const SEVERITIES = new Set(["info", "warning", "critical"]);
function record(value: unknown, allowed: readonly string[]): value is Record<string, any> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return false;
  const keys = Reflect.ownKeys(value);
  if (keys.some(key => typeof key !== "string" || !allowed.includes(key))) return false;
  for (const key of keys as string[]) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) return false;
  }
  return true;
}
function timestamp(value: unknown): value is string {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) return false;
  try { return new Date(value).toISOString() === value; } catch { return false; }
}
function identifier(value: unknown): value is string {
  return typeof value === "string" && value.length <= 80 && IDENTIFIER.test(value);
}
function compare(value: number, comparator: string, threshold: number): boolean {
  switch (comparator) {
    case "greater_than": return value > threshold;
    case "greater_than_or_equal": return value >= threshold;
    case "less_than": return value < threshold;
    case "less_than_or_equal": return value <= threshold;
    default: return false;
  }
}

/**
 * Validates an immutable alert rule. This is a deterministic policy layer only:
 * it does not collect metrics, persist alert state, notify users or change health.
 */
export function defineHealthAlertRule(input: unknown) {
  if (!record(input, ["ruleId", "metric", "comparator", "threshold", "severity", "forDurationMs", "enabled"])) {
    throw new TypeError("Health alert rule must be a plain object containing only enumerable data properties from the approved schema.");
  }
  if (!identifier(input.ruleId)) throw new TypeError("A stable health alert rule identifier is required.");
  if (typeof input.metric !== "string" || !METRICS.has(input.metric)) throw new TypeError("Health alert metric is unsupported.");
  if (typeof input.comparator !== "string" || !COMPARATORS.has(input.comparator)) throw new TypeError("Health alert comparator is unsupported.");
  if (typeof input.threshold !== "number" || !Number.isFinite(input.threshold) || input.threshold < 0) {
    throw new TypeError("Health alert threshold must be a finite non-negative number.");
  }
  if ((input.metric === "request_error_rate" || input.metric === "mongo_selection_failure_rate") && input.threshold > 1) {
    throw new TypeError("Rate thresholds must be between zero and one.");
  }
  if (typeof input.severity !== "string" || !SEVERITIES.has(input.severity)) throw new TypeError("Health alert severity is unsupported.");
  if (!Number.isSafeInteger(input.forDurationMs) || input.forDurationMs < 0 || input.forDurationMs > 86_400_000) {
    throw new TypeError("Alert duration must be an integer between zero and 24 hours.");
  }
  if (typeof input.enabled !== "boolean") throw new TypeError("Health alert enabled must be explicit.");
  return Object.freeze({
    schemaVersion: 1,
    ruleId: input.ruleId,
    metric: input.metric,
    comparator: input.comparator,
    threshold: input.threshold,
    severity: input.severity,
    forDurationMs: input.forDurationMs,
    enabled: input.enabled
  });
}

/**
 * Evaluates one trusted, bounded metric sample against a rule.
 * The caller must supply breachStartedAt from durable state when forDurationMs > 0.
 * Tenant/user identifiers and arbitrary labels are intentionally not accepted.
 */
export function evaluateHealthAlert(ruleInput: unknown, sample: unknown) {
  const rule = defineHealthAlertRule(ruleInput);
  if (!record(sample, ["metric", "service", "dependency", "value", "observedAt", "breachStartedAt"])) {
    throw new TypeError("Health alert sample must be a plain object containing only enumerable data properties from the approved schema.");
  }
  if (sample.metric !== rule.metric) throw new TypeError("Health alert sample metric does not match the rule.");
  if (!identifier(sample.service)) throw new TypeError("A bounded service identifier is required.");
  if (sample.dependency !== undefined && !identifier(sample.dependency)) throw new TypeError("Dependency identifier is invalid.");
  if (typeof sample.value !== "number" || !Number.isFinite(sample.value) || sample.value < 0) {
    throw new TypeError("Health alert sample value must be finite and non-negative.");
  }
  if ((sample.metric === "request_error_rate" || sample.metric === "mongo_selection_failure_rate") && sample.value > 1) {
    throw new TypeError("Rate samples must be between zero and one.");
  }
  if (!timestamp(sample.observedAt)) throw new TypeError("Health alert sample observedAt must be canonical ISO 8601.");
  if (sample.breachStartedAt !== undefined && !timestamp(sample.breachStartedAt)) {
    throw new TypeError("Health alert breachStartedAt must be canonical ISO 8601.");
  }

  const breached = rule.enabled && compare(sample.value, rule.comparator, rule.threshold);
  const fingerprint = [rule.ruleId, sample.service, sample.dependency ?? "service"].join(":");
  if (!breached) {
    return Object.freeze({
      fingerprint,
      ruleId: rule.ruleId,
      metric: rule.metric,
      severity: rule.severity,
      state: "resolved" as const,
      observedAt: sample.observedAt,
      value: sample.value,
      threshold: rule.threshold
    });
  }

  const breachStartedAt = sample.breachStartedAt ?? sample.observedAt;
  const elapsedMs = Date.parse(sample.observedAt) - Date.parse(breachStartedAt);
  if (elapsedMs < 0) throw new TypeError("Breach start cannot be later than observation time.");
  return Object.freeze({
    fingerprint,
    ruleId: rule.ruleId,
    metric: rule.metric,
    severity: rule.severity,
    state: elapsedMs >= rule.forDurationMs ? "firing" as const : "pending" as const,
    observedAt: sample.observedAt,
    breachStartedAt,
    value: sample.value,
    threshold: rule.threshold
  });
}
