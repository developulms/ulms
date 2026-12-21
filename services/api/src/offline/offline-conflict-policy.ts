const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const FIELD = /^[A-Za-z][A-Za-z0-9_.-]{0,127}$/;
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

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function isVersion(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER;
}
function validateFields(value: unknown): readonly string[] {
  if (!Array.isArray(value) || value.length > MAX_FIELDS) invalid();
  const seen = new Set<string>();
  for (const field of value) {
    if (typeof field !== "string" || !FIELD.test(field) || seen.has(field)) invalid();
    seen.add(field);
  }
  return value as string[];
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
  if (!isPlainRecord(input) ||
      typeof input.tenantId !== "string" || !ID.test(input.tenantId) ||
      typeof input.resourceId !== "string" || !ID.test(input.resourceId) ||
      typeof input.mutationId !== "string" || !ID.test(input.mutationId) ||
      typeof input.resourceType !== "string" || !RESOURCE_TYPES.has(input.resourceType) ||
      !isVersion(input.baseVersion) || !isVersion(input.serverVersion) ||
      input.serverVersion < input.baseVersion) invalid();

  const localFields = validateFields(input.localChangedFields);
  const serverFields = validateFields(input.serverChangedFields);
  if (localFields.length === 0) invalid();
  const common = {
    schemaVersion: 1 as const,
    tenantId: input.tenantId,
    resourceId: input.resourceId,
    mutationId: input.mutationId,
    resourceType: input.resourceType,
    baseVersion: input.baseVersion,
    serverVersion: input.serverVersion
  };

  if (input.serverVersion === input.baseVersion) {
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
  if (SAFE_DISJOINT_MERGE_TYPES.has(input.resourceType) && conflictingFields.length === 0) {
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
