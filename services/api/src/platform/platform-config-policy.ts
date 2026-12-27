import { types as utilTypes } from "node:util";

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
const SENSITIVE_KEY = /(SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE|API_KEY|ACCESS_KEY|CLIENT_KEY|CREDENTIAL|SIGNING_KEY|ENCRYPTION_KEY|DATABASE_URL|CONNECTION_STRING)/;
const SECRET_REF = /^secret:\/\/[a-z][a-z0-9-]{1,31}\/[A-Za-z0-9._/-]{1,180}(?:#[A-Za-z0-9._-]{1,64})?$/;
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
function snapshotRecord(value: unknown, label: string): Record<string, unknown> {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError(label + " must be a plain object.");
    if (utilTypes.isProxy(value)) throw new TypeError(label + " could not be safely inspected.");
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) throw new TypeError(label + " must be a plain object.");
    const keys = Reflect.ownKeys(value);
    if (keys.length > 16) throw new TypeError(label + " contains too many fields.");
    const snapshot: Record<string, unknown> = Object.create(null);
    for (const key of keys) {
      if (typeof key !== "string") throw new TypeError(label + " contains unsupported symbol fields.");
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
        throw new TypeError(label + " must contain only enumerable data properties.");
      }
      snapshot[key] = descriptor.value;
    }
    return snapshot;
  } catch (error) {
    if (error instanceof TypeError && /must be|must contain|contains unsupported/.test(error.message)) throw error;
    throw new TypeError(label + " could not be safely inspected.");
  }
}
function id(value: unknown): value is string { return typeof value === "string" && ID.test(value); }
function instant(value: unknown): value is string {
  if (typeof value !== "string" || !INSTANT.test(value)) return false;
  const ms = Date.parse(value);
  const canonical = new Date(ms).toISOString();
  return Number.isFinite(ms) && (canonical === value || canonical.replace(".000Z", "Z") === value);
}
function validSecretReference(value: unknown): value is string {
  if (typeof value !== "string" || !SECRET_REF.test(value)) return false;
  const pathStart = value.indexOf("/", "secret://".length);
  if (pathStart < 0) return false;
  const path = value.slice(pathStart + 1).split("#", 1)[0];
  const segments = path.split("/");
  return segments.every(segment => segment.length > 0 && segment !== "." && segment !== "..");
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
  const data = snapshotRecord(input, "Platform config change") as unknown as ConfigChangeInput;
  const allowed = new Set(["changeId", "key", "environment", "operation", "valueKind", "value", "secretReference", "revision", "requestedBy", "requestedAt"]);
  if (Object.keys(data).some(key => !allowed.has(key))) throw new TypeError("Config change contains unsupported fields.");
  for (const field of ["changeId", "requestedBy"] as const) if (!id(data[field])) throw new TypeError(field + " must be a valid identifier.");
  if (typeof data.key !== "string" || !KEY.test(data.key)) throw new TypeError("Config key must use uppercase environment-variable syntax.");
  if (!["development", "preview", "production"].includes(data.environment)) throw new TypeError("Config environment is invalid.");
  if (!["set", "delete"].includes(data.operation)) throw new TypeError("Config operation is invalid.");
  if (!Number.isSafeInteger(data.revision) || data.revision < 1) throw new TypeError("Config revision must be a positive safe integer.");
  if (!instant(data.requestedAt)) throw new TypeError("Config request timestamp must be valid UTC.");
  const result: {
    schemaVersion: 1; changeId: string; key: string; environment: ConfigEnvironment;
    operation: "set" | "delete"; valueKind?: "plain" | "secret_reference";
    value?: string; secretReference?: string; revision: number;
    requestedBy: string; requestedAt: string; status: "pending_approval";
  } = {
    schemaVersion: 1, changeId: data.changeId, key: data.key, environment: data.environment,
    operation: data.operation, revision: data.revision, requestedBy: data.requestedBy,
    requestedAt: data.requestedAt, status: "pending_approval"
  };
  if (data.operation === "delete") {
    if (data.value !== undefined || data.secretReference !== undefined || data.valueKind !== undefined) {
      throw new TypeError("Delete changes cannot carry values or secret references.");
    }
  } else if (data.valueKind === "secret_reference") {
    if (data.value !== undefined || !validSecretReference(data.secretReference)) {
      throw new TypeError("Secret values must be represented by an approved secret reference only.");
    }
    result.valueKind = "secret_reference";
    result.secretReference = data.secretReference;
  } else if (data.valueKind === "plain") {
    if (data.secretReference !== undefined || !bounded(data.value) || data.value.length === 0) {
      throw new TypeError("Plain config values must be non-empty and bounded.");
    }
    if (SENSITIVE_KEY.test(data.key)) throw new TypeError("Sensitive config keys require a secret reference, never a plaintext value.");
    result.valueKind = "plain";
    result.value = data.value;
  } else {
    throw new TypeError("Set changes must declare plain or secret_reference value kind.");
  }
  return Object.freeze(result);
}
export type PlatformConfigApproval = Readonly<ConfigApprovalInput & { schemaVersion: 1 }>;
export function createPlatformConfigApproval(input: ConfigApprovalInput): PlatformConfigApproval {
  const data = snapshotRecord(input, "Platform config approval") as unknown as ConfigApprovalInput;
  const allowed = new Set(["changeId", "requesterId", "approverId", "approvedAt", "authorizationReference", "auditReference"]);
  if (Object.keys(data).some(key => !allowed.has(key))) throw new TypeError("Config approval contains unsupported fields.");
  for (const field of ["changeId", "requesterId", "approverId", "authorizationReference", "auditReference"] as const) {
    if (!id(data[field])) throw new TypeError(field + " must be a valid identifier.");
  }
  if (data.requesterId === data.approverId) throw new TypeError("Config requester and approver must be different people.");
  if (!instant(data.approvedAt)) throw new TypeError("Approval timestamp must be valid UTC.");
  return Object.freeze({ schemaVersion: 1, ...data });
}
export type PlatformConfigSyncIntent = Readonly<ConfigSyncInput & { schemaVersion: 1; status: "queued" }>;
export function createPlatformConfigSyncIntent(
  input: ConfigSyncInput,
  change: PlatformConfigChange,
  approval: PlatformConfigApproval
): PlatformConfigSyncIntent {
  const data = snapshotRecord(input, "Platform config sync intent") as unknown as ConfigSyncInput;
  const changeData = snapshotRecord(change, "Approved platform config change");
  const approvalData = snapshotRecord(approval, "Platform config approval");
  const changeFields = new Set(["schemaVersion", "changeId", "key", "environment", "operation",
    "valueKind", "value", "secretReference", "revision", "requestedBy", "requestedAt", "status"]);
  const approvalFields = new Set(["schemaVersion", "changeId", "requesterId", "approverId",
    "approvedAt", "authorizationReference", "auditReference"]);
  if (Object.keys(changeData).some(key => !changeFields.has(key)) ||
      Object.keys(approvalData).some(key => !approvalFields.has(key))) {
    throw new TypeError("Change or approval evidence contains unsupported fields.");
  }
  const { schemaVersion: changeSchemaVersion, status: changeStatus, ...changeInput } = changeData;
  const { schemaVersion: approvalSchemaVersion, ...approvalInput } = approvalData;
  const verifiedChange = createPlatformConfigChange(changeInput as unknown as ConfigChangeInput);
  const verifiedApproval = createPlatformConfigApproval(approvalInput as unknown as ConfigApprovalInput);
  const allowed = new Set(["changeId", "revision", "target", "provider", "idempotencyKey", "requestedAt"]);
  if (Object.keys(data).some(key => !allowed.has(key))) throw new TypeError("Config sync intent contains unsupported fields.");
  if (!id(data.changeId) || !id(data.idempotencyKey)) throw new TypeError("Sync identifiers must be valid.");
  if (!Number.isSafeInteger(data.revision) || data.revision < 1) throw new TypeError("Sync revision must be positive.");
  if (!["development", "preview", "production"].includes(data.target) || data.provider !== "vercel") throw new TypeError("Unsupported deployment target.");
  if (!instant(data.requestedAt)) throw new TypeError("Sync timestamp must be valid UTC.");

  if (changeSchemaVersion !== 1 || changeStatus !== "pending_approval" ||
      verifiedChange.changeId !== data.changeId || verifiedChange.revision !== data.revision ||
      verifiedChange.environment !== data.target) {
    throw new TypeError("Sync intent must reference the exact pending configuration change.");
  }
  if (approvalSchemaVersion !== 1 || verifiedApproval.changeId !== data.changeId ||
      verifiedApproval.requesterId !== verifiedChange.requestedBy ||
      verifiedApproval.approvedAt < verifiedChange.requestedAt ||
      data.requestedAt < verifiedApproval.approvedAt) {
    throw new TypeError("Sync intent requires matching independent approval and audit evidence.");
  }
  return Object.freeze({ schemaVersion: 1, ...data, status: "queued" });
}
