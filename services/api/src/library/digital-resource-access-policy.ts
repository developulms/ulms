export type DigitalResourceAction = "view" | "download" | "offline";
export type DigitalResourceLicenseStatus = "active" | "suspended" | "revoked";
export interface DigitalResourceLicense {
  readonly tenantId: string; readonly resourceId: string; readonly status: DigitalResourceLicenseStatus;
  readonly startsAt: number; readonly endsAt: number; readonly allowedActions: readonly DigitalResourceAction[];
  readonly allowedAudience: readonly string[]; readonly maxConcurrentSessions: number; readonly offlineAllowed: boolean;
}
export interface DigitalResourceAccessInput {
  readonly trustedTenantId: string; readonly subjectId: string; readonly subjectRoles: readonly string[];
  readonly resourceId: string; readonly action: DigitalResourceAction; readonly activeSessions: number; readonly now: number;
}
export interface DigitalResourceAccessDecision {
  readonly allowed: boolean;
  readonly code: "DIGITAL_ACCESS_ALLOWED" | "DIGITAL_ACCESS_INPUT_INVALID" | "DIGITAL_ACCESS_LICENSE_INVALID" |
    "DIGITAL_ACCESS_TENANT_MISMATCH" | "DIGITAL_ACCESS_RESOURCE_MISMATCH" | "DIGITAL_ACCESS_LICENSE_INACTIVE" |
    "DIGITAL_ACCESS_OUTSIDE_LICENSE_WINDOW" | "DIGITAL_ACCESS_ACTION_NOT_LICENSED" |
    "DIGITAL_ACCESS_AUDIENCE_DENIED" | "DIGITAL_ACCESS_CONCURRENCY_LIMIT" | "DIGITAL_ACCESS_OFFLINE_NOT_LICENSED";
}
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const ACTIONS: readonly DigitalResourceAction[] = ["view", "download", "offline"];
function validIdentifier(value: unknown): value is string { return typeof value === "string" && IDENTIFIER.test(value); }
function validLicense(license: DigitalResourceLicense): boolean {
  return !!license && validIdentifier(license.tenantId) && validIdentifier(license.resourceId) &&
    ["active", "suspended", "revoked"].includes(license.status) &&
    Number.isSafeInteger(license.startsAt) && Number.isSafeInteger(license.endsAt) &&
    license.startsAt >= 0 && license.endsAt > license.startsAt &&
    Array.isArray(license.allowedActions) && license.allowedActions.length > 0 &&
    license.allowedActions.every(action => ACTIONS.includes(action)) &&
    new Set(license.allowedActions).size === license.allowedActions.length &&
    Array.isArray(license.allowedAudience) && license.allowedAudience.length > 0 &&
    license.allowedAudience.every(validIdentifier) && new Set(license.allowedAudience).size === license.allowedAudience.length &&
    Number.isSafeInteger(license.maxConcurrentSessions) && license.maxConcurrentSessions >= 1 &&
    typeof license.offlineAllowed === "boolean";
}
/** Pure metadata policy. Callers must enforce trusted identity, persistence, atomic session leases, audit/outbox and secure delivery. */
export function evaluateDigitalResourceAccess(license: DigitalResourceLicense, input: DigitalResourceAccessInput): DigitalResourceAccessDecision {
  if (!input || !validIdentifier(input.trustedTenantId) || !validIdentifier(input.subjectId) ||
      !validIdentifier(input.resourceId) || !Array.isArray(input.subjectRoles) || input.subjectRoles.length === 0 ||
      !input.subjectRoles.every(validIdentifier) || !ACTIONS.includes(input.action) ||
      !Number.isSafeInteger(input.now) || input.now < 0 ||
      !Number.isSafeInteger(input.activeSessions) || input.activeSessions < 0) {
    return { allowed: false, code: "DIGITAL_ACCESS_INPUT_INVALID" };
  }
  if (!validLicense(license)) return { allowed: false, code: "DIGITAL_ACCESS_LICENSE_INVALID" };
  if (license.tenantId !== input.trustedTenantId) return { allowed: false, code: "DIGITAL_ACCESS_TENANT_MISMATCH" };
  if (license.resourceId !== input.resourceId) return { allowed: false, code: "DIGITAL_ACCESS_RESOURCE_MISMATCH" };
  if (license.status !== "active") return { allowed: false, code: "DIGITAL_ACCESS_LICENSE_INACTIVE" };
  if (input.now < license.startsAt || input.now >= license.endsAt) return { allowed: false, code: "DIGITAL_ACCESS_OUTSIDE_LICENSE_WINDOW" };
  if (!license.allowedActions.includes(input.action)) return { allowed: false, code: "DIGITAL_ACCESS_ACTION_NOT_LICENSED" };
  if (!input.subjectRoles.some(role => license.allowedAudience.includes(role))) return { allowed: false, code: "DIGITAL_ACCESS_AUDIENCE_DENIED" };
  if (input.activeSessions >= license.maxConcurrentSessions) return { allowed: false, code: "DIGITAL_ACCESS_CONCURRENCY_LIMIT" };
  if (input.action === "offline" && !license.offlineAllowed) return { allowed: false, code: "DIGITAL_ACCESS_OFFLINE_NOT_LICENSED" };
  return { allowed: true, code: "DIGITAL_ACCESS_ALLOWED" };
}
