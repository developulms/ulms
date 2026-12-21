const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

export type ResourceType = "compute" | "memory" | "storage" | "database_connections" | "queue_depth";
export interface ResourceUtilizationObservation {
  readonly resourceId: string;
  readonly resourceType: ResourceType;
  readonly sourceMetricId: string;
  readonly unit: "millicores" | "bytes" | "connections" | "messages";
  readonly capacity: number;
  readonly used: number;
  readonly windowStart: string;
  readonly windowEnd: string;
  readonly observedAt: string;
  readonly sampleCount: number;
}
export interface ResourceUtilizationThresholds {
  readonly warningUtilization: number;
  readonly criticalUtilization: number;
  readonly minimumSamples: number;
}
export interface ResourceUtilizationEvaluationInput {
  readonly observation: ResourceUtilizationObservation;
  readonly thresholds: ResourceUtilizationThresholds;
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
  return typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
}
function invalid(): never {
  throw new TypeError("Resource utilization observation or thresholds are invalid.");
}
const expectedUnit: Readonly<Record<ResourceType, ResourceUtilizationObservation["unit"]>> = Object.freeze({
  compute: "millicores",
  memory: "bytes",
  storage: "bytes",
  database_connections: "connections",
  queue_depth: "messages"
});

/**
 * Evaluates one source-attributed capacity observation.
 * This pure policy does not collect telemetry, calculate historical trends, or invent missing capacity.
 */
export function evaluateResourceUtilization(
  input: ResourceUtilizationEvaluationInput,
  now: Date = new Date()
) {
  if (!isRecord(input) || !isRecord(input.observation) || !isRecord(input.thresholds) ||
      !(now instanceof Date) || !Number.isFinite(now.getTime())) invalid();

  const observation = input.observation;
  const thresholds = input.thresholds;
  if (typeof observation.resourceId !== "string" || !ID.test(observation.resourceId) ||
      typeof observation.sourceMetricId !== "string" || !ID.test(observation.sourceMetricId) ||
      !["compute", "memory", "storage", "database_connections", "queue_depth"].includes(observation.resourceType as string) ||
      observation.unit !== expectedUnit[observation.resourceType as ResourceType] ||
      !isBoundedInteger(observation.capacity, 1, 1_000_000_000_000_000) ||
      !isBoundedInteger(observation.used, 0, 1_000_000_000_000_000) ||
      !isTimestamp(observation.windowStart) || !isTimestamp(observation.windowEnd) ||
      !isTimestamp(observation.observedAt) ||
      !isBoundedInteger(observation.sampleCount, 1, 1_000_000) ||
      typeof thresholds.warningUtilization !== "number" || !Number.isFinite(thresholds.warningUtilization) ||
      thresholds.warningUtilization < 0.5 || thresholds.warningUtilization > 0.95 ||
      typeof thresholds.criticalUtilization !== "number" || !Number.isFinite(thresholds.criticalUtilization) ||
      thresholds.criticalUtilization <= thresholds.warningUtilization || thresholds.criticalUtilization > 1.5 ||
      !isBoundedInteger(thresholds.minimumSamples, 1, 1_000_000) ||
      (input.freshnessSeconds !== undefined && !isBoundedInteger(input.freshnessSeconds, 30, 86_400))) invalid();

  const start = Date.parse(observation.windowStart as string);
  const end = Date.parse(observation.windowEnd as string);
  const observed = Date.parse(observation.observedAt as string);
  const current = now.getTime();
  const freshnessSeconds = input.freshnessSeconds ?? 300;
  if (end <= start || end - start < 60_000 || end - start > 86_400_000 ||
      end > current + 300_000 || observed < end || observed > current + 300_000) invalid();

  const capacity = observation.capacity as number;
  const used = observation.used as number;
  const utilization = used / capacity;
  const headroom = capacity - used;
  let status: "healthy" | "warning" | "critical" | "unknown" = "healthy";
  let reason = "WITHIN_CAPACITY";
  if (current - observed > freshnessSeconds * 1000) {
    status = "unknown";
    reason = "TELEMETRY_STALE";
  } else if ((observation.sampleCount as number) < (thresholds.minimumSamples as number)) {
    status = "unknown";
    reason = "INSUFFICIENT_SAMPLE_SIZE";
  } else if (utilization >= (thresholds.criticalUtilization as number) || utilization > 1) {
    status = "critical";
    reason = "CAPACITY_EXHAUSTED";
  } else if (utilization >= (thresholds.warningUtilization as number)) {
    status = "warning";
    reason = "CAPACITY_PRESSURE";
  }

  return Object.freeze({
    schemaVersion: 1,
    status,
    reason,
    resourceId: observation.resourceId as string,
    resourceType: observation.resourceType as ResourceType,
    sourceMetricId: observation.sourceMetricId as string,
    unit: observation.unit as ResourceUtilizationObservation["unit"],
    capacity,
    used,
    headroom,
    utilization,
    utilizationPercent: utilization * 100,
    sampleCount: observation.sampleCount as number,
    windowStart: observation.windowStart as string,
    windowEnd: observation.windowEnd as string,
    observedAt: observation.observedAt as string,
    thresholds: Object.freeze({
      warningUtilization: thresholds.warningUtilization as number,
      criticalUtilization: thresholds.criticalUtilization as number,
      minimumSamples: thresholds.minimumSamples as number
    })
  });
}
