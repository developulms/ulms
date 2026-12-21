const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const ADAPTER_ID = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+){0,7}$/;
const SEMVER = /^(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)$/;
const SECRET_REF = /^secret:\\/\\/[A-Za-z0-9][A-Za-z0-9._/-]*$/;
const CAPABILITY = /^[a-z][a-z0-9]*(?:[._:-][a-z0-9]+){0,7}$/;
const CATEGORIES = new Set(["identity", "learning", "assessment", "payments", "messaging", "hosting", "storage", "analytics", "student-information", "other"]);
const AUTH_MODES = new Set(["oauth2-client-credentials", "oauth2-authorization-code", "signed-webhook", "api-key-reference", "mutual-tls"]);
const STATUSES = new Set(["draft", "active", "suspended", "retired"]);

function record(value: unknown): value is Record<string, any> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function timestamp(value: unknown): value is string {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) return false;
  try { return new Date(value).toISOString() === value; } catch { return false; }
}
function endpoint(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return url.protocol === "https:" && !url.username && !url.password &&
      !url.search && !url.hash && host !== "localhost" &&
      !host.endsWith(".localhost") && !host.endsWith(".local") &&
      !host.endsWith(".internal") && (url.href === value || url.href === value + "/");
  } catch { return false; }
}
function fail(): never {
  throw new TypeError("Platform integration registration is invalid.");
}

export interface PlatformIntegrationRegistrationInput {
  readonly providerId: string;
  readonly adapterId: string;
  readonly adapterVersion: string;
  readonly category: string;
  readonly displayName: string;
  readonly endpoint: string;
  readonly authMode: string;
  readonly secretReference: string;
  readonly capabilities: readonly string[];
  readonly scope: { readonly kind: "platform" | "tenant"; readonly tenantId: string | null };
  readonly status: "draft" | "active" | "suspended" | "retired";
  readonly revision: number;
  readonly actorId: string;
  readonly approverId?: string;
  readonly approvedAt?: string;
  readonly changedAt: string;
  readonly reason: string;
}

/**
 * Validates MAC-004 provider/infrastructure registration metadata only.
 * It never resolves secrets, makes network requests, or grants authorization.
 */
export function definePlatformIntegrationRegistration(input: PlatformIntegrationRegistrationInput, now: Date = new Date()) {
  if (!record(input)) fail();
  const allowed = new Set([
    "providerId", "adapterId", "adapterVersion", "category", "displayName", "endpoint",
    "authMode", "secretReference", "capabilities", "scope", "status", "revision",
    "actorId", "approverId", "approvedAt", "changedAt", "reason"
  ]);
  if (Object.keys(input).some(key => !allowed.has(key))) fail();
  if (!ID.test(input.providerId) || !ADAPTER_ID.test(input.adapterId) ||
      typeof input.adapterVersion !== "string" || !SEMVER.test(input.adapterVersion) ||
      !CATEGORIES.has(input.category) || typeof input.displayName !== "string" ||
      input.displayName.trim().length < 2 || input.displayName.trim().length > 120 ||
      !endpoint(input.endpoint) || !AUTH_MODES.has(input.authMode) ||
      typeof input.secretReference !== "string" || !SECRET_REF.test(input.secretReference) ||
      input.secretReference.includes("..") || !record(input.scope) ||
      Object.keys(input.scope).some(key => !["kind", "tenantId"].includes(key)) ||
      !((input.scope.kind === "platform" && input.scope.tenantId === null) ||
        (input.scope.kind === "tenant" && typeof input.scope.tenantId === "string" && ID.test(input.scope.tenantId))) ||
      !STATUSES.has(input.status) || !Number.isSafeInteger(input.revision) || input.revision < 1 ||
      !ID.test(input.actorId) || !(input.approverId === undefined || ID.test(input.approverId)) ||
      !(input.approvedAt === undefined || timestamp(input.approvedAt)) ||
      !timestamp(input.changedAt) || !(now instanceof Date) || !Number.isFinite(now.getTime()) ||
      Date.parse(input.changedAt) > now.getTime() + 300000 ||
      typeof input.reason !== "string" || input.reason.trim().length < 10 || input.reason.trim().length > 500 ||
      !Array.isArray(input.capabilities) || input.capabilities.length < 1 || input.capabilities.length > 32 ||
      input.capabilities.some(value => typeof value !== "string" || !CAPABILITY.test(value)) ||
      new Set(input.capabilities).size !== input.capabilities.length) fail();

  if (input.status === "active" &&
      (!input.approverId || input.approverId === input.actorId || !input.approvedAt ||
       Date.parse(input.approvedAt) < Date.parse(input.changedAt) ||
       Date.parse(input.approvedAt) > now.getTime())) fail();

  return Object.freeze({
    schemaVersion: 1,
    ...input,
    displayName: input.displayName.trim(),
    scope: Object.freeze({ ...input.scope }),
    capabilities: Object.freeze([...input.capabilities])
  });
}

const TRANSITIONS: Readonly<Record<string, readonly string[]>> = Object.freeze({
  draft: Object.freeze(["active", "suspended", "retired"]),
  active: Object.freeze(["suspended", "retired"]),
  suspended: Object.freeze(["active", "retired"]),
  retired: Object.freeze([])
});

/** Evaluates a requested lifecycle transition; callers must separately enforce MAC permissions and persist/audit atomically. */
export function evaluatePlatformIntegrationTransition(input: {
  readonly currentStatus: string;
  readonly requestedStatus: string;
  readonly actorId: string;
  readonly approverId?: string;
  readonly approvedAt?: string;
  readonly changedAt: string;
  readonly reason: string;
}, now: Date = new Date()) {
  if (!record(input) || !STATUSES.has(input.currentStatus) || !STATUSES.has(input.requestedStatus) ||
      !ID.test(input.actorId) || !timestamp(input.changedAt) ||
      typeof input.reason !== "string" || input.reason.trim().length < 10 ||
      input.reason.trim().length > 500 || !(now instanceof Date) || !Number.isFinite(now.getTime()) ||
      Date.parse(input.changedAt) > now.getTime() + 300000) {
    return Object.freeze({ allowed: false as const, reason: "INVALID_REQUEST" as const });
  }
  if (!TRANSITIONS[input.currentStatus].includes(input.requestedStatus)) {
    return Object.freeze({ allowed: false as const, reason: "TRANSITION_NOT_ALLOWED" as const });
  }
  if (input.requestedStatus === "active") {
    if (!input.approverId || !ID.test(input.approverId) || input.approverId === input.actorId ||
        !timestamp(input.approvedAt) || Date.parse(input.approvedAt) < Date.parse(input.changedAt) ||
        Date.parse(input.approvedAt) > now.getTime()) {
      return Object.freeze({ allowed: false as const, reason: "INDEPENDENT_APPROVAL_REQUIRED" as const });
    }
  }
  return Object.freeze({
    allowed: true as const,
    reason: "LIFECYCLE_TRANSITION_VALIDATED" as const,
    from: input.currentStatus,
    to: input.requestedStatus,
    actorId: input.actorId,
    approverId: input.approverId ?? null,
    approvedAt: input.approvedAt ?? null,
    changedAt: input.changedAt,
    reasonText: input.reason.trim()
  });
}
