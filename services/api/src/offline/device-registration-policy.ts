import { types as utilTypes } from "node:util";

export type DevicePlatform = "web" | "android" | "ios" | "windows" | "macos" | "linux";
export type DeviceStatus = "pending" | "active" | "suspended" | "revoked";
export type DeviceAction = "approve" | "suspend" | "reactivate" | "revoke";

export interface DeviceRegistrationRequest {
  readonly tenantId: string;
  readonly subjectId: string;
  readonly deviceId: string;
  readonly platform: DevicePlatform;
  readonly label: string;
  /** SHA-256 digest of the public-key thumbprint; never the private key. */
  readonly publicKeyThumbprint: string;
  readonly requestedAt: number;
}
export interface RegisteredDevice extends DeviceRegistrationRequest {
  readonly status: DeviceStatus;
  readonly approvedBy?: string;
  readonly approvedAt?: number;
  readonly suspendedBy?: string;
  readonly suspendedAt?: number;
  readonly revokedBy?: string;
  readonly revokedAt?: number;
  readonly version: number;
}
export interface DeviceTransition {
  readonly action: DeviceAction;
  readonly actorId: string;
  readonly reason: string;
  readonly at: number;
  readonly expectedVersion: number;
}
export interface DevicePolicyDecision {
  readonly allowed: boolean;
  readonly code: string;
  readonly device?: RegisteredDevice;
}

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const THUMBPRINT = /^[A-Za-z0-9_-]{43}$/;
const PLATFORMS = new Set<DevicePlatform>(["web", "android", "ios", "windows", "macos", "linux"]);
const DEVICE_FIELDS = [
  "tenantId", "subjectId", "deviceId", "platform", "label", "publicKeyThumbprint",
  "requestedAt", "status", "approvedBy", "approvedAt", "suspendedBy", "suspendedAt",
  "revokedBy", "revokedAt", "version"
] as const;
const REQUEST_FIELDS = DEVICE_FIELDS.slice(0, 7);
const TRANSITION_FIELDS = ["action", "actorId", "reason", "at", "expectedVersion"] as const;

function snapshotRecord(value: unknown, allowed: readonly string[], required: readonly string[]): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || utilTypes.isProxy(value) || Array.isArray(value)) return null;
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.some(key => typeof key !== "string" || !allowed.includes(key))) return null;
    const descriptors = Object.getOwnPropertyDescriptors(value);
    const snapshot: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const key of keys as string[]) {
      const descriptor = descriptors[key];
      if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) return null;
      snapshot[key] = descriptor.value;
    }
    if (required.some(key => !Object.prototype.hasOwnProperty.call(snapshot, key))) return null;
    return snapshot;
  } catch {
    return null;
  }
}
function validIdentifier(value: unknown): value is string {
  return typeof value === "string" && IDENTIFIER.test(value);
}
function denied(code: string): DevicePolicyDecision {
  return Object.freeze({ allowed: false, code });
}
function validPlatform(value: unknown): value is DevicePlatform {
  return typeof value === "string" && PLATFORMS.has(value as DevicePlatform);
}
function validDeviceShape(device: Record<string, unknown>): boolean {
  if (!validIdentifier(device.tenantId) || !validIdentifier(device.subjectId) ||
      !validIdentifier(device.deviceId) || !validPlatform(device.platform) ||
      typeof device.label !== "string" || device.label.trim().length < 1 || device.label.length > 80 ||
      typeof device.publicKeyThumbprint !== "string" || !THUMBPRINT.test(device.publicKeyThumbprint) ||
      !Number.isSafeInteger(device.requestedAt) || (device.requestedAt as number) < 0 ||
      !["pending", "active", "suspended", "revoked"].includes(String(device.status)) ||
      !Number.isSafeInteger(device.version) || (device.version as number) < 1) return false;
  for (const [actor, at] of [["approvedBy", "approvedAt"], ["suspendedBy", "suspendedAt"], ["revokedBy", "revokedAt"]]) {
    const actorValue = device[actor], timeValue = device[at];
    if (actorValue !== undefined && !validIdentifier(actorValue)) return false;
    if (timeValue !== undefined && (!Number.isSafeInteger(timeValue) || (timeValue as number) < 0)) return false;
    if ((actorValue === undefined) !== (timeValue === undefined)) return false;
  }
  return true;
}

/**
 * Validates an enrollment request and creates a pending record.
 * This is a deterministic policy helper only: callers must persist the result
 * with trusted tenant context, audit/outbox and transactional uniqueness.
 */
export function evaluateDeviceRegistration(input: DeviceRegistrationRequest): DevicePolicyDecision {
  const source = snapshotRecord(input, REQUEST_FIELDS, REQUEST_FIELDS);
  if (!source || !validIdentifier(source.tenantId) || !validIdentifier(source.subjectId) ||
      !validIdentifier(source.deviceId)) return denied("DEVICE_IDENTITY_INVALID");
  if (!validPlatform(source.platform)) return denied("DEVICE_PLATFORM_UNSUPPORTED");
  if (typeof source.label !== "string" || source.label.trim().length < 1 || source.label.length > 80) {
    return denied("DEVICE_LABEL_INVALID");
  }
  if (typeof source.publicKeyThumbprint !== "string" || !THUMBPRINT.test(source.publicKeyThumbprint)) {
    return denied("DEVICE_PUBLIC_KEY_THUMBPRINT_INVALID");
  }
  if (!Number.isSafeInteger(source.requestedAt) || (source.requestedAt as number) < 0) return denied("DEVICE_REQUEST_TIME_INVALID");
  const device = Object.freeze({
    tenantId: source.tenantId as string, subjectId: source.subjectId as string, deviceId: source.deviceId as string,
    platform: source.platform as DevicePlatform, label: (source.label as string).trim(),
    publicKeyThumbprint: source.publicKeyThumbprint as string, requestedAt: source.requestedAt as number,
    status: "pending" as const, version: 1
  });
  return Object.freeze({ allowed: true, code: "DEVICE_ENROLLMENT_PENDING_APPROVAL", device });
}

/** Applies an explicit, version-checked administrative transition to detached validated snapshots. */
export function evaluateDeviceTransition(device: RegisteredDevice, command: DeviceTransition): DevicePolicyDecision {
  const current = snapshotRecord(device, DEVICE_FIELDS, REQUEST_FIELDS.concat(["status", "version"]));
  const action = snapshotRecord(command, TRANSITION_FIELDS, TRANSITION_FIELDS);
  if (!current || !validDeviceShape(current) || !action || !validIdentifier(action.actorId)) {
    return denied("DEVICE_TRANSITION_IDENTITY_INVALID");
  }
  if (!Number.isSafeInteger(action.expectedVersion) || action.expectedVersion !== current.version) {
    return denied("DEVICE_VERSION_CONFLICT");
  }
  if (!Number.isSafeInteger(action.at) || (action.at as number) < 0 ||
      typeof action.reason !== "string" || action.reason.trim().length < 8 || action.reason.length > 500) {
    return denied("DEVICE_TRANSITION_METADATA_INVALID");
  }
  const actorId = action.actorId as string;
  const operation = action.action;
  if (actorId === current.subjectId && (operation === "approve" || operation === "reactivate")) {
    return denied("DEVICE_INDEPENDENT_APPROVAL_REQUIRED");
  }

  let next: Record<string, unknown>;
  switch (operation) {
    case "approve":
      if (current.status !== "pending") return denied("DEVICE_NOT_PENDING");
      next = { ...current, status: "active", approvedBy: actorId, approvedAt: action.at, version: (current.version as number) + 1 };
      break;
    case "suspend":
      if (current.status !== "active") return denied("DEVICE_NOT_ACTIVE");
      next = { ...current, status: "suspended", suspendedBy: actorId, suspendedAt: action.at, version: (current.version as number) + 1 };
      break;
    case "reactivate":
      if (current.status !== "suspended") return denied("DEVICE_NOT_SUSPENDED");
      next = { ...current, status: "active", approvedBy: actorId, approvedAt: action.at, version: (current.version as number) + 1 };
      break;
    case "revoke":
      if (current.status === "revoked") return denied("DEVICE_ALREADY_REVOKED");
      next = { ...current, status: "revoked", revokedBy: actorId, revokedAt: action.at, version: (current.version as number) + 1 };
      break;
    default:
      return denied("DEVICE_ACTION_UNSUPPORTED");
  }
  return Object.freeze({ allowed: true, code: "DEVICE_TRANSITION_ALLOWED", device: Object.freeze(next) as unknown as RegisteredDevice });
}
