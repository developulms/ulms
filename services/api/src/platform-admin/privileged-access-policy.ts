import type { PlatformAdminStepUpDecision } from "./platform-admin-step-up";

const IDENTIFIER = /^[a-z][a-z0-9]*(?:[._:-][a-z0-9]+){0,7}$/;
const PERMISSIONS = new Set([
  "platform.grant.manage",
  "platform.security.manage",
  "platform.secret.manage",
  "platform.integration.manage",
  "platform.environment.manage",
  "platform.backup.restore",
  "platform.hosting.manage"
]);
const MAX_GRANT_DURATION_MS = 4 * 60 * 60 * 1000;

function plainRecord(value: unknown): value is Record<string, any> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function identifier(value: unknown): value is string {
  return typeof value === "string" && value.length <= 128 &&
    value === value.trim() && IDENTIFIER.test(value);
}
function isoTimestamp(value: unknown): value is string {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) return false;
  try { return new Date(value).toISOString() === value; } catch { return false; }
}

export type PrivilegedAccessDecision =
  | { readonly allowed: true; readonly reason: "GRANT_VERIFIED"; readonly grantId: string }
  | { readonly allowed: false; readonly reason:
      | "INVALID_REQUEST"
      | "INVALID_GRANT"
      | "STEP_UP_REQUIRED"
      | "GRANT_INACTIVE"
      | "GRANT_NOT_YET_VALID"
      | "GRANT_EXPIRED"
      | "ACTOR_MISMATCH"
      | "PERMISSION_MISMATCH"
      | "SCOPE_MISMATCH" };

export function definePrivilegedAccessGrant(input: unknown) {
  if (!plainRecord(input)) throw new TypeError("Privileged access grant must be a plain object.");
  const allowed = new Set([
    "grantId", "actorId", "permission", "scope", "validFrom", "validUntil",
    "status", "approvedBy", "approvedAt", "justification", "requestId"
  ]);
  if (Object.keys(input).some(key => !allowed.has(key))) throw new TypeError("Privileged access grant contains unsupported fields.");
  if (!identifier(input.grantId) || !identifier(input.actorId) || !identifier(input.approvedBy)) {
    throw new TypeError("Grant, actor and approver identifiers must be bounded identifiers.");
  }
  if (input.actorId === input.approvedBy) throw new TypeError("Privileged access grants require independent approval.");
  if (typeof input.permission !== "string" || !PERMISSIONS.has(input.permission)) {
    throw new TypeError("Privileged permission is not in the approved privilege registry.");
  }
  if (!plainRecord(input.scope)) throw new TypeError("Privileged grant scope must be explicit.");
  if (input.scope.kind === "platform") {
    if (Object.keys(input.scope).length !== 1) throw new TypeError("Platform scope contains unsupported fields.");
  } else if (input.scope.kind === "tenant") {
    if (Object.keys(input.scope).length !== 2 || !identifier(input.scope.tenantId)) {
      throw new TypeError("Tenant scope requires one explicit tenant identifier.");
    }
  } else {
    throw new TypeError("Privileged grant scope must be platform or tenant scoped.");
  }
  if (!isoTimestamp(input.validFrom) || !isoTimestamp(input.validUntil) || !isoTimestamp(input.approvedAt)) {
    throw new TypeError("Grant validity and approval timestamps must be canonical ISO 8601.");
  }
  const start = Date.parse(input.validFrom);
  const end = Date.parse(input.validUntil);
  const approved = Date.parse(input.approvedAt);
  if (end <= start || end - start > MAX_GRANT_DURATION_MS || approved > start) {
    throw new TypeError("Grant validity must be positive, at most four hours, and approved before activation.");
  }
  if (input.status !== "ACTIVE") throw new TypeError("Only explicitly active, approved grants can be evaluated.");
  if (typeof input.justification !== "string" || input.justification.trim().length < 20 ||
      input.justification.trim().length > 1000 || input.justification !== input.justification.trim()) {
    throw new TypeError("A bounded, non-empty privileged access justification is required.");
  }
  if (!identifier(input.requestId)) throw new TypeError("A stable privileged access request identifier is required.");

  return Object.freeze({
    schemaVersion: 1,
    grantId: input.grantId,
    actorId: input.actorId,
    permission: input.permission,
    scope: Object.freeze(input.scope.kind === "platform"
      ? { kind: "platform" as const }
      : { kind: "tenant" as const, tenantId: input.scope.tenantId }),
    validFrom: input.validFrom,
    validUntil: input.validUntil,
    status: "ACTIVE" as const,
    approvedBy: input.approvedBy,
    approvedAt: input.approvedAt,
    justification: input.justification,
    requestId: input.requestId
  });
}

/** Evaluates a validated grant against trusted identity, scope, time and signed step-up decision. */
export function evaluatePrivilegedAccessGrant(input: {
  readonly principalId: unknown;
  readonly permission: unknown;
  readonly tenantId?: unknown;
  readonly grant: unknown;
  readonly stepUp: PlatformAdminStepUpDecision;
  readonly now?: Date;
}): PrivilegedAccessDecision {
  if (!identifier(input.principalId) || typeof input.permission !== "string" ||
      !PERMISSIONS.has(input.permission) || (input.tenantId !== undefined && !identifier(input.tenantId))) {
    return { allowed: false, reason: "INVALID_REQUEST" };
  }
  if (!input.stepUp || input.stepUp.allowed !== true) return { allowed: false, reason: "STEP_UP_REQUIRED" };
  let grant: ReturnType<typeof definePrivilegedAccessGrant>;
  try { grant = definePrivilegedAccessGrant(input.grant); }
  catch { return { allowed: false, reason: "INVALID_GRANT" }; }
  const now = input.now ?? new Date();
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) return { allowed: false, reason: "INVALID_REQUEST" };
  if (grant.status !== "ACTIVE") return { allowed: false, reason: "GRANT_INACTIVE" };
  if (grant.actorId !== input.principalId) return { allowed: false, reason: "ACTOR_MISMATCH" };
  if (grant.permission !== input.permission) return { allowed: false, reason: "PERMISSION_MISMATCH" };
  const nowMs = now.getTime();
  if (nowMs < Date.parse(grant.validFrom)) return { allowed: false, reason: "GRANT_NOT_YET_VALID" };
  if (nowMs >= Date.parse(grant.validUntil)) return { allowed: false, reason: "GRANT_EXPIRED" };
  if (grant.scope.kind === "platform") {
    if (input.tenantId !== undefined) return { allowed: false, reason: "SCOPE_MISMATCH" };
  } else if (input.tenantId !== grant.scope.tenantId) {
    return { allowed: false, reason: "SCOPE_MISMATCH" };
  }
  return { allowed: true, reason: "GRANT_VERIFIED", grantId: grant.grantId };
}
