const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const FIELD_SEGMENT = /^[A-Za-z][A-Za-z0-9_-]{0,127}$/;\nconst UNSAFE_FIELD_SEGMENTS = new Set(["constructor", "prototype", "__proto__"]);\nfunction isSafeFieldPath(value: string): boolean {\n  const segments = value.split(".");\n  return segments.length > 0 && segments.every(segment =>\n    FIELD_SEGMENT.test(segment) && !UNSAFE_FIELD_SEGMENTS.has(segment)\n  );\n}
const RESOURCE_TYPES = new Set([
  "grade", "transcript", "financial_ledger", "identity", "enrollment",
  "attendance", "assessment", "draft_note", "personal_preference"
]);
const SAFE_DISJOINT_MERGE_TYPES = new Set(["draft_note", "personal_preference"]);
const MAX_FIELDS = 100;

export type OfflineConflictResourceType =
  | "grade" | "transcript" | "financial_ledger" | "identity"
  | "enrollment" | "attendance" | "assessment"
  | "draft_note" | "personal_preference";

export interface OfflineConflictEvaluationInput {
  readonly tenantId: string;
  readonly resourceId: string;
  readonly mutationId: string;
  readonly resourceType: OfflineConflictResourceType;
  readonly baseVersion: number;
  readonly serverVersion: number;
  readonly localChangedFields: readonly string[];
  readonly serverChangedFields: readonly string[];
}

import { types as utilTypes } from "node:util";

function snapshotConflictRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || utilTypes.isProxy(value) || Array.isArray(value)) return null;
  const allowed = new Set(["tenantId","resourceId","mutationId","resourceType","baseVersion","serverVersion","localChangedFields","serverChangedFields"]);
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const snapshot: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    const keys = Reflect.ownKeys(value);
    if (keys.some(key => typeof key !== "string" || !allowed.has(key))) return null;
    for (const key of keys as string[]) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) return null;
      snapshot[key] = descriptor.value;
    }
    return snapshot;
  } catch {
    return null;
  }
}
function isVersion(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER;
}
function validateFields(value: unknown): readonly string[] {
  if (utilTypes.isProxy(value) || !Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > MAX_FIELDS) invalid();
  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1 || !keys.includes("length")) invalid();
  const result: string[] = [];
  const seen = new Set<string>();
  for (let index = 0; index < value.length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) invalid();
    const field = descriptor.value;
    if (typeof field !== "string" || field.length > 128 || !isSafeFieldPath(field) || seen.has(field)) invalid();
    seen.add(field);
    result.push(field);
  }
  return Object.freeze(result);
}
function invalid(): never {
  throw new TypeError("Offline conflict evaluation input is invalid.");
}

/**
 * Produces a deterministic conflict decision only; it never mutates or persists records.
 * Protected academic, financial and identity domains are never automatically merged.
 * The caller remains responsible for authorization, tenant-bound persistence, idempotency,
 * audit history and revalidation at commit time.
 */
export function evaluateOfflineConflict(input: OfflineConflictEvaluationInput) {
  const source = snapshotConflictRecord(input);
  if (!source ||
      typeof source.tenantId !== "string" || !ID.test(source.tenantId) ||
      typeof source.resourceId !== "string" || !ID.test(source.resourceId) ||
      typeof source.mutationId !== "string" || !ID.test(source.mutationId) ||
      typeof source.resourceType !== "string" || !RESOURCE_TYPES.has(source.resourceType) ||
      !isVersion(source.baseVersion) || !isVersion(source.serverVersion) ||
      (source.serverVersion as number) < (source.baseVersion as number)) invalid();

  const localFields = validateFields(source.localChangedFields);
  const serverFields = validateFields(source.serverChangedFields);
  if (localFields.length === 0) invalid();
  const common = {
    schemaVersion: 1 as const,
    tenantId: source.tenantId as string,
    resourceId: source.resourceId as string,
    mutationId: source.mutationId as string,
    resourceType: source.resourceType as OfflineConflictResourceType,
    baseVersion: source.baseVersion as number,
    serverVersion: source.serverVersion as number
  };

  if (source.serverVersion === source.baseVersion) {
    return Object.freeze({
      ...common,
      decision: "APPLY_LOCAL" as const,
      reason: "SERVER_VERSION_UNCHANGED",
      conflictingFields: Object.freeze([] as string[])
    });
  }

  if (serverFields.length === 0) {
    return Object.freeze({
      ...common,
      decision: "MANUAL_REVIEW" as const,
      reason: "SERVER_CHANGE_SET_UNAVAILABLE",
      conflictingFields: Object.freeze([] as string[])
    });
  }

  const serverFieldSet = new Set(serverFields);
  const conflictingFields = localFields.filter(field => serverFieldSet.has(field)).sort();
  if (SAFE_DISJOINT_MERGE_TYPES.has(source.resourceType as OfflineConflictResourceType) && conflictingFields.length === 0) {
    return Object.freeze({
      ...common,
      decision: "MERGE_DISJOINT_FIELDS" as const,
      reason: "NON_OVERLAPPING_LOW_RISK_FIELDS",
      conflictingFields: Object.freeze([] as string[])
    });
  }

  return Object.freeze({
    ...common,
    decision: "MANUAL_REVIEW" as const,
    reason: conflictingFields.length > 0
      ? "OVERLAPPING_FIELD_CHANGES"
      : "PROTECTED_OR_NON_MERGEABLE_RESOURCE",
    conflictingFields: Object.freeze(conflictingFields)
  });
}
