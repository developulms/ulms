import { types as utilTypes } from "node:util";

export type PlatformHealthStatus = "healthy" | "degraded" | "unavailable" | "unknown";
export interface PlatformHealthComponentInput {
  readonly componentId: string; readonly serviceName: string; readonly status: PlatformHealthStatus;
  readonly checkedAt: string; readonly sourceReference: string; readonly latencyP95Ms?: number;
  readonly errorRateBps?: number; readonly availabilityBps?: number;
}
export interface PlatformHealthSnapshotInput {
  readonly snapshotId: string; readonly generatedAt: string; readonly staleAfterSeconds: number;
  readonly components: readonly PlatformHealthComponentInput[];
}
type EffectiveComponent = Readonly<PlatformHealthComponentInput & { freshness: "fresh" | "stale"; effectiveStatus: PlatformHealthStatus }>;
export interface PlatformHealthSnapshot {
  readonly schemaVersion: 1; readonly snapshotId: string; readonly generatedAt: string; readonly staleAfterSeconds: number;
  readonly snapshotFreshness: "fresh" | "stale"; readonly overallStatus: PlatformHealthStatus;
  readonly counts: Readonly<{ total: number; healthy: number; degraded: number; unavailable: number; unknown: number }>;
  readonly components: readonly EffectiveComponent[];
}
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/;
const LABEL = /^[A-Za-z0-9][A-Za-z0-9 ._:/()-]{0,79}$/;
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
const STATUS_ORDER: Readonly<Record<PlatformHealthStatus, number>> = Object.freeze({ healthy: 0, degraded: 1, unknown: 2, unavailable: 3 });
const SNAPSHOT_KEYS = new Set(["snapshotId", "generatedAt", "staleAfterSeconds", "components"]);
const COMPONENT_KEYS = new Set(["componentId", "serviceName", "status", "checkedAt", "sourceReference", "latencyP95Ms", "errorRateBps", "availabilityBps"]);
function invalid(): never { throw new TypeError("Platform health snapshot is invalid."); }
function readPlainRecord(value: unknown, allowedKeys: ReadonlySet<string>): Record<string, unknown> {
  if (!value || typeof value !== "object" || utilTypes.isProxy(value) || Array.isArray(value)) invalid();
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) invalid();
    const snapshot: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string" || !allowedKeys.has(key)) invalid();
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || descriptor.enumerable !== true || !Object.prototype.hasOwnProperty.call(descriptor, "value")) invalid();
      snapshot[key] = descriptor.value;
    }
    return snapshot;
  } catch {
    invalid();
  }
}
function readArray(value: unknown, maxLength: number): unknown[] {
  if (utilTypes.isProxy(value) || !Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length < 1 || value.length > maxLength) invalid();
  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1 || !keys.includes("length")) invalid();
  const items: unknown[] = [];
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || descriptor.enumerable !== true || !Object.prototype.hasOwnProperty.call(descriptor, "value")) invalid();
    items.push(descriptor.value);
  }
  return items;
}
function isInstant(value: unknown): value is string {
  if (typeof value !== "string" || !INSTANT.test(value)) return false;
  const milliseconds = Date.parse(value);
  if (!Number.isFinite(milliseconds)) return false;
  try { return new Date(milliseconds).toISOString() === value || new Date(milliseconds).toISOString().replace(".000Z", "Z") === value; }
  catch { return false; }
}
function isBoundedInteger(value: unknown, minimum: number, maximum: number): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= minimum && value <= maximum;
}
function readOptionalMetric(record: Record<string, unknown>, key: "latencyP95Ms" | "errorRateBps" | "availabilityBps", maximum: number): number | undefined {
  if (!Object.prototype.hasOwnProperty.call(record, key)) return undefined;
  const value = record[key];
  if (!isBoundedInteger(value, 0, maximum)) invalid();
  return value;
}
/** Validates already-collected health evidence; it never infers health from missing telemetry. */
export function createPlatformHealthSnapshot(input: PlatformHealthSnapshotInput, now: Date = new Date()): PlatformHealthSnapshot {
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) invalid();
  const snapshot = readPlainRecord(input, SNAPSHOT_KEYS);
  const snapshotId = snapshot.snapshotId; const generatedAt = snapshot.generatedAt; const staleAfterSeconds = snapshot.staleAfterSeconds;
  if (typeof snapshotId !== "string" || !ID.test(snapshotId) || !isInstant(generatedAt) || !isBoundedInteger(staleAfterSeconds, 15, 3600)) invalid();
  const generatedAtMs = Date.parse(generatedAt); const nowMs = now.getTime();
  if (generatedAtMs > nowMs + 300_000) invalid();
  const snapshotFreshness = nowMs - generatedAtMs > staleAfterSeconds * 1000 ? "stale" as const : "fresh" as const;
  const rawComponents = readArray(snapshot.components, 100); const seen = new Set<string>();
  const components: EffectiveComponent[] = rawComponents.map(raw => {
    const component = readPlainRecord(raw, COMPONENT_KEYS);
    const componentId = component.componentId; const serviceName = component.serviceName; const status = component.status;
    const checkedAt = component.checkedAt; const sourceReference = component.sourceReference;
    if (typeof componentId !== "string" || !ID.test(componentId) || seen.has(componentId) ||
        typeof serviceName !== "string" || !LABEL.test(serviceName) ||
        (typeof status !== "string" || !["healthy", "degraded", "unavailable", "unknown"].includes(status)) ||
        !isInstant(checkedAt) || Date.parse(checkedAt) > generatedAtMs ||
        typeof sourceReference !== "string" || !ID.test(sourceReference)) invalid();
    seen.add(componentId);
    const latencyP95Ms = readOptionalMetric(component, "latencyP95Ms", 600_000);
    const errorRateBps = readOptionalMetric(component, "errorRateBps", 10_000);
    const availabilityBps = readOptionalMetric(component, "availabilityBps", 10_000);
    const freshness = generatedAtMs - Date.parse(checkedAt) > staleAfterSeconds * 1000 ? "stale" as const : "fresh" as const;
    const effectiveStatus: PlatformHealthStatus = snapshotFreshness === "stale" || freshness === "stale" ? "unknown" : status as PlatformHealthStatus;
    return Object.freeze({ componentId, serviceName, status: status as PlatformHealthStatus, checkedAt, sourceReference,
      ...(latencyP95Ms === undefined ? {} : { latencyP95Ms }), ...(errorRateBps === undefined ? {} : { errorRateBps }),
      ...(availabilityBps === undefined ? {} : { availabilityBps }), freshness, effectiveStatus }) as EffectiveComponent;
  });
  const counts = { total: components.length, healthy: components.filter(x => x.effectiveStatus === "healthy").length,
    degraded: components.filter(x => x.effectiveStatus === "degraded").length, unavailable: components.filter(x => x.effectiveStatus === "unavailable").length,
    unknown: components.filter(x => x.effectiveStatus === "unknown").length };
  const overallStatus = components.reduce<PlatformHealthStatus>((worst, component) =>
    STATUS_ORDER[component.effectiveStatus] > STATUS_ORDER[worst] ? component.effectiveStatus : worst, "healthy");
  return Object.freeze({ schemaVersion: 1, snapshotId, generatedAt, staleAfterSeconds, snapshotFreshness,
    overallStatus, counts: Object.freeze(counts), components: Object.freeze(components) });
}
