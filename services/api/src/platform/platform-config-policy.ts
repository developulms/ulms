type ConfigEnvironment = "development" | "preview" | "production";
type ConfigChangeInput = {
  changeId: string; key: string; environment: ConfigEnvironment; operation: "set" | "delete";
  valueKind?: "plain" | "secret_reference"; value?: string; secretReference?: string;
  revision: number; requestedBy: string; requestedAt: string;
};
type ConfigApprovalInput = {
  changeId: string; requesterId: string; approverId: string; approvedAt: string;
  authorizationReference: string; auditReference: string;
};
type ConfigSyncInput = {
  changeId: string; revision: number; target: ConfigEnvironment;
  provider: "vercel"; idempotencyKey: string; requestedAt: string;
};
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/;
const KEY = /^[A-Z][A-Z0-9_]{1,63}$/;
const SENSITIVE_KEY = /(SECRET|TOKEN|PASSWORD|PRIVATE|API_KEY|CLIENT_KEY|DATABASE_URL|CONNECTION_STRING)/;
const SECRET_REF = /^secret:\/\/[a-z][a-z0-9-]{1,31}\/[A-Za-z0-9._/-]{1,180}(?:#[A-Za-z0-9._-]{1,64})?$/;
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
function plain(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
function id(value: unknown): value is string { return typeof value === "string" && ID.test(value); }
function instant(value: unknown): value is string {
  if (typeof value !== "string" || !INSTANT.test(value)) return false;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && new Date(ms).toISOString().replace(".000Z", "Z") === value;
}
function bounded(value: unknown, max = 4096): value is string {
  return typeof value === "string" && value.length <= max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value);
}
export type PlatformConfigChange = Readonly<{
  schemaVersion: 1; changeId: string; key: string; environment: ConfigEnvironment;
  operation: "set" | "delete"; valueKind?: "plain" | "secret_reference";
  value?: string; secretReference?: string; revision: number;
  requestedBy: string; requestedAt: string; status: "pending_approval";
}>;
export function createPlatformConfigChange(input: ConfigChangeInput): PlatformConfigChange {
  if (!plain(input)) throw new TypeError("Platform config change must be a plain object.");
  const allowed = new Set(["changeId", "key", "environment", "operation", "valueKind", "value", "secretReference", "revision", "requestedBy", "requestedAt"]);
  if (Object.keys(input).some(key => !allowed.has(key))) throw new TypeError("Config change contains unsupported fields.");
  for (const field of ["changeId", "requestedBy"] as const) if (!id(input[field])) throw new TypeError(field + " must be a valid identifier.");
  if (!KEY.test(input.key)) throw new TypeError("Config key must use uppercase environment-variable syntax.");
  if (!["development", "preview", "production"].includes(input.environment)) throw new TypeError("Config environment is invalid.");
  if (!["set", "delete"].includes(input.operation)) throw new TypeError("Config operation is invalid.");
  if (!Number.isSafeInteger(input.revision) || input.revision < 1) throw new TypeError("Config revision must be a positive safe integer.");
  if (!instant(input.requestedAt)) throw new TypeError("Config request timestamp must be valid UTC.");
  const result: {
    schemaVersion: 1; changeId: string; key: string; environment: ConfigEnvironment;
    operation: "set" | "delete"; valueKind?: "plain" | "secret_reference";
    value?: string; secretReference?: string; revision: number;
    requestedBy: string; requestedAt: string; status: "pending_approval";
  } = {
    schemaVersion: 1, changeId: input.changeId, key: input.key, environment: input.environment,
    operation: input.operation, revision: input.revision, requestedBy: input.requestedBy,
    requestedAt: input.requestedAt, status: "pending_approval"
  };
  if (input.operation === "delete") {
    if (input.value !== undefined || input.secretReference !== undefined || input.valueKind !== undefined) {
      throw new TypeError("Delete changes cannot carry values or secret references.");
    }
  } else if (input.valueKind === "secret_reference") {
    if (input.value !== undefined || typeof input.secretReference !== "string" || !SECRET_REF.test(input.secretReference)) {
      throw new TypeError("Secret values must be represented by an approved secret reference only.");
    }
    result.valueKind = "secret_reference";
    result.secretReference = input.secretReference;
  } else if (input.valueKind === "plain") {
    if (input.secretReference !== undefined || !bounded(input.value) || input.value.length === 0) {
      throw new TypeError("Plain config values must be non-empty and bounded.");
    }
    if (SENSITIVE_KEY.test(input.key)) throw new TypeError("Sensitive config keys require a secret reference, never a plaintext value.");
    result.valueKind = "plain";
    result.value = input.value;
  } else {
    throw new TypeError("Set changes must declare plain or secret_reference value kind.");
  }
  return Object.freeze(result);
}
export type PlatformConfigApproval = Readonly<ConfigApprovalInput & { schemaVersion: 1 }>;
export function createPlatformConfigApproval(input: ConfigApprovalInput): PlatformConfigApproval {
  if (!plain(input)) throw new TypeError("Config approval must be a plain object.");
  const allowed = new Set(["changeId", "requesterId", "approverId", "approvedAt", "authorizationReference", "auditReference"]);
  if (Object.keys(input).some(key => !allowed.has(key))) throw new TypeError("Config approval contains unsupported fields.");
  for (const field of ["changeId", "requesterId", "approverId", "authorizationReference", "auditReference"] as const) {
    if (!id(input[field])) throw new TypeError(field + " must be a valid identifier.");
  }
  if (input.requesterId === input.approverId) throw new TypeError("Config requester and approver must be different people.");
  if (!instant(input.approvedAt)) throw new TypeError("Approval timestamp must be valid UTC.");
  return Object.freeze({ schemaVersion: 1, ...input });
}
export type PlatformConfigSyncIntent = Readonly<ConfigSyncInput & { schemaVersion: 1; status: "queued" }>;
export function createPlatformConfigSyncIntent(input: ConfigSyncInput): PlatformConfigSyncIntent {
  if (!plain(input)) throw new TypeError("Config sync intent must be a plain object.");
  const allowed = new Set(["changeId", "revision", "target", "provider", "idempotencyKey", "requestedAt"]);
  if (Object.keys(input).some(key => !allowed.has(key))) throw new TypeError("Config sync intent contains unsupported fields.");
  if (!id(input.changeId) || !id(input.idempotencyKey)) throw new TypeError("Sync identifiers must be valid.");
  if (!Number.isSafeInteger(input.revision) || input.revision < 1) throw new TypeError("Sync revision must be positive.");
  if (!["development", "preview", "production"].includes(input.target) || input.provider !== "vercel") throw new TypeError("Unsupported deployment target.");
  if (!instant(input.requestedAt)) throw new TypeError("Sync timestamp must be valid UTC.");
  return Object.freeze({ schemaVersion: 1, ...input, status: "queued" });
}
