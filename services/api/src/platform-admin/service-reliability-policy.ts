const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const STATUSES = new Set(["healthy", "degraded", "unknown"]);

export interface ServiceReliabilityObservation {
  readonly serviceId: string;
  readonly windowStart: string;
  readonly windowEnd: string;
  readonly observedAt: string;
  readonly requestCount: number;
  readonly successfulRequests: number;
  readonly failedRequests: number;
  readonly p95LatencyMs: number;
}
export interface ServiceReliabilitySlo {
  readonly minimumAvailability: number;
  readonly maximumErrorRate: number;
  readonly maximumP95LatencyMs: number;
}
export interface ServiceReliabilityEvaluationInput {
  readonly observation: ServiceReliabilityObservation;
  readonly slo: ServiceReliabilitySlo;
  readonly minimumSamples: number;
  readonly freshnessSeconds?: number;
}
function isRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function isTimestamp(value: unknown): value is string {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) return false;
  try { return new Date(value).toISOString() === value; } catch { return false; }
}
function isBoundedInteger(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max;
}
function invalid(): never {
  throw new TypeError("Service reliability observation or SLO is invalid.");
}

/**
 * Evaluates a bounded, already-aggregated service telemetry observation.
 * This pure policy does not collect telemetry, infer missing data, or claim uptime outside its window.
 */
export function evaluateServiceReliability(input: ServiceReliabilityEvaluationInput, now: Date = new Date()) {
  if (!isRecord(input) || !isRecord(input.observation) || !isRecord(input.slo) ||
      !(now instanceof Date) || !Number.isFinite(now.getTime())) invalid();
  const observation = input.observation;
  const slo = input.slo;
  if (!ID.test(String(observation.serviceId ?? "")) ||
      !isTimestamp(observation.windowStart) || !isTimestamp(observation.windowEnd) ||
      !isTimestamp(observation.observedAt) ||
      !isBoundedInteger(observation.requestCount, 1, 1_000_000_000) ||
      !isBoundedInteger(observation.successfulRequests, 0, observation.requestCount as number) ||
      !isBoundedInteger(observation.failedRequests, 0, observation.requestCount as number) ||
      observation.successfulRequests + observation.failedRequests !== observation.requestCount ||
      typeof observation.p95LatencyMs !== "number" || !Number.isFinite(observation.p95LatencyMs) ||
      observation.p95LatencyMs < 0 || observation.p95LatencyMs > 300_000 ||
      typeof slo.minimumAvailability !== "number" || !Number.isFinite(slo.minimumAvailability) ||
      slo.minimumAvailability < 0.9 || slo.minimumAvailability > 1 ||
      typeof slo.maximumErrorRate !== "number" || !Number.isFinite(slo.maximumErrorRate) ||
      slo.maximumErrorRate < 0 || slo.maximumErrorRate > 0.1 ||
      typeof slo.maximumP95LatencyMs !== "number" || !Number.isFinite(slo.maximumP95LatencyMs) ||
      slo.maximumP95LatencyMs < 1 || slo.maximumP95LatencyMs > 300_000 ||
      !isBoundedInteger(input.minimumSamples, 1, 1_000_000) ||
      (input.freshnessSeconds !== undefined && !isBoundedInteger(input.freshnessSeconds, 30, 86_400))) invalid();

  const start = Date.parse(observation.windowStart as string);
  const end = Date.parse(observation.windowEnd as string);
  const observed = Date.parse(observation.observedAt as string);
  const current = now.getTime();
  const freshnessSeconds = input.freshnessSeconds ?? 300;
  if (end <= start || end - start < 300_000 || end - start > 86_400_000 ||
      end > current + 300_000 || observed < end || observed > current + 300_000) invalid();

  const requestCount = observation.requestCount as number;
  const availability = (observation.successfulRequests as number) / requestCount;
  const errorRate = (observation.failedRequests as number) / requestCount;
  const common = {
    serviceId: observation.serviceId as string,
    windowStart: observation.windowStart as string,
    windowEnd: observation.windowEnd as string,
    observedAt: observation.observedAt as string,
    requestCount,
    successfulRequests: observation.successfulRequests as number,
    failedRequests: observation.failedRequests as number,
    availability,
    errorRate,
    p95LatencyMs: observation.p95LatencyMs as number,
    slo: Object.freeze({
      minimumAvailability: slo.minimumAvailability as number,
      maximumErrorRate: slo.maximumErrorRate as number,
      maximumP95LatencyMs: slo.maximumP95LatencyMs as number
    })
  };

  let status: "healthy" | "degraded" | "unknown" = "healthy";
  let reason = "WITHIN_DEFINED_SLO";
  if (current - observed > freshnessSeconds * 1000) {
    status = "unknown";
    reason = "TELEMETRY_STALE";
  } else if (requestCount < input.minimumSamples) {
    status = "unknown";
    reason = "INSUFFICIENT_SAMPLE_SIZE";
  } else if (availability < (slo.minimumAvailability as number) ||
      errorRate > (slo.maximumErrorRate as number) ||
      (observation.p95LatencyMs as number) > (slo.maximumP95LatencyMs as number)) {
    status = "degraded";
    reason = "SLO_THRESHOLD_BREACHED";
  }

  return Object.freeze({
    schemaVersion: 1,
    status,
    reason,
    ...common
  });
}
