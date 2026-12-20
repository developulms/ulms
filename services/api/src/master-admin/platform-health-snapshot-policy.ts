type HealthStatus = "healthy" | "degraded" | "unavailable" | "unknown";
type HealthComponentInput = {
  componentId: string; serviceName: string; status: HealthStatus; checkedAt: string;
  sourceReference: string; latencyP95Ms?: number; errorRateBps?: number; availabilityBps?: number;
};
type PlatformHealthSnapshotInput = {
  snapshotId: string; generatedAt: string; staleAfterSeconds: number;
  components: HealthComponentInput[];
};
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/;
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
const ORDER: Record<HealthStatus, number> = { healthy: 0, degraded: 1, unknown: 2, unavailable: 3 };
function plain(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
function instant(value: unknown): value is string {
  if (typeof value !== "string" || !INSTANT.test(value)) return false;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && new Date(ms).toISOString().replace(".000Z", "Z") === value;
}
function id(value: unknown): value is string { return typeof value === "string" && ID.test(value); }
function label(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= 120 &&
    !/[\u0000-\u001f\u007f]/.test(value);
}
export type PlatformHealthSnapshot = Readonly<{
  schemaVersion: 1; snapshotId: string; generatedAt: string; staleAfterSeconds: number;
  overallStatus: HealthStatus;
  components: readonly Readonly<HealthComponentInput & { freshness: "fresh" | "stale"; effectiveStatus: HealthStatus }>[];
}>;
export function createPlatformHealthSnapshot(input: PlatformHealthSnapshotInput): PlatformHealthSnapshot {
  if (!plain(input)) throw new TypeError("Health snapshot must be a plain object.");
  const allowed = new Set(["snapshotId", "generatedAt", "staleAfterSeconds", "components"]);
  if (Object.keys(input).some(key => !allowed.has(key))) throw new TypeError("Health snapshot contains unsupported fields.");
  if (!id(input.snapshotId) || !instant(input.generatedAt)) throw new TypeError("Snapshot identifier and UTC generation time are required.");
  if (!Number.isSafeInteger(input.staleAfterSeconds) || input.staleAfterSeconds < 15 || input.staleAfterSeconds > 3600) {
    throw new TypeError("Staleness window must be 15–3600 seconds.");
  }
  if (!Array.isArray(input.components) || input.components.length < 1 || input.components.length > 100) {
    throw new TypeError("Snapshot must contain 1–100 health components.");
  }
  const seen = new Set<string>();
  const components = input.components.map(component => {
    if (!plain(component)) throw new TypeError("Health component must be a plain object.");
    const fields = new Set(["componentId", "serviceName", "status", "checkedAt", "sourceReference", "latencyP95Ms", "errorRateBps", "availabilityBps"]);
    if (Object.keys(component).some(key => !fields.has(key))) throw new TypeError("Health component contains unsupported fields.");
    if (!id(component.componentId) || seen.has(component.componentId)) throw new TypeError("Component identifiers must be valid and unique.");
    seen.add(component.componentId);
    if (!label(component.serviceName) || !label(component.sourceReference)) throw new TypeError("Component name and source reference are required.");
    if (!["healthy", "degraded", "unavailable", "unknown"].includes(component.status)) throw new TypeError("Health status is invalid.");
    if (!instant(component.checkedAt) || Date.parse(component.checkedAt) > Date.parse(input.generatedAt)) {
      throw new TypeError("Component check time must be valid and cannot be in the future.");
    }
    if (component.latencyP95Ms !== undefined &&
        (!Number.isSafeInteger(component.latencyP95Ms) || component.latencyP95Ms < 0 || component.latencyP95Ms > 600000)) {
      throw new TypeError("P95 latency must be between 0 and 600000 milliseconds.");
    }
    if (component.errorRateBps !== undefined &&
        (!Number.isSafeInteger(component.errorRateBps) || component.errorRateBps < 0 || component.errorRateBps > 10000)) {
      throw new TypeError("Error rate must be expressed in basis points from 0 to 10000.");
    }
    if (component.availabilityBps !== undefined &&
        (!Number.isSafeInteger(component.availabilityBps) || component.availabilityBps < 0 || component.availabilityBps > 10000)) {
      throw new TypeError("Availability must be expressed in basis points from 0 to 10000.");
    }
    const freshness = Date.parse(input.generatedAt) - Date.parse(component.checkedAt) <= input.staleAfterSeconds * 1000 ? "fresh" : "stale";
    const effectiveStatus: HealthStatus = freshness === "stale" ? "unknown" : component.status;
    return Object.freeze({ ...component, freshness, effectiveStatus });
  });
  const overallStatus = components.reduce<HealthStatus>(
    (worst, component) => ORDER[component.effectiveStatus] > ORDER[worst] ? component.effectiveStatus : worst,
    "healthy"
  );
  return Object.freeze({
    schemaVersion: 1, snapshotId: input.snapshotId, generatedAt: input.generatedAt,
    staleAfterSeconds: input.staleAfterSeconds, overallStatus, components: Object.freeze(components)
  });
}
