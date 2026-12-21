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

function validIdentifier(value: unknown): value is string {
  return typeof value === "string" && IDENTIFIER.test(value);
}

function denied(code: string): DevicePolicyDecision {
  return { allowed: false, code };
}

/**
 * Validates an enrollment request and creates a pending record.
 * This is a deterministic policy helper only: callers must persist the result
 * with trusted tenant context, audit/outbox and transactional uniqueness.
 */
export function evaluateDeviceRegistration(input: DeviceRegistrationRequest): DevicePolicyDecision {
  if (!input || typeof input !== "object" ||
      !validIdentifier(input.tenantId) || !validIdentifier(input.subjectId) ||
      !validIdentifier(input.deviceId)) return denied("DEVICE_IDENTITY_INVALID");
  if (!PLATFORMS.has(input.platform)) return denied("DEVICE_PLATFORM_UNSUPPORTED");
  if (typeof input.label !== "string" || input.label.trim().length < 1 || input.label.length > 80) {
    return denied("DEVICE_LABEL_INVALID");
  }
  if (typeof input.publicKeyThumbprint !== "string" || !THUMBPRINT.test(input.publicKeyThumbprint)) {
    return denied("DEVICE_PUBLIC_KEY_THUMBPRINT_INVALID");
  }
  if (!Number.isSafeInteger(input.requestedAt) || input.requestedAt < 0) return denied("DEVICE_REQUEST_TIME_INVALID");
  return {
    allowed: true,
    code: "DEVICE_ENROLLMENT_PENDING_APPROVAL",
    device: { ...input, label: input.label.trim(), status: "pending", version: 1 }
  };
}

/** Applies an explicit, version-checked administrative transition. */
export function evaluateDeviceTransition(
  device: RegisteredDevice,
  command: DeviceTransition
): DevicePolicyDecision {
  if (!device || typeof device !== "object" ||
      !validIdentifier(device.tenantId) || !validIdentifier(device.subjectId) ||
      !validIdentifier(device.deviceId) || !validIdentifier(command?.actorId)) {
    return denied("DEVICE_TRANSITION_IDENTITY_INVALID");
  }
  if (!Number.isSafeInteger(command.expectedVersion) || command.expectedVersion !== device.version) {
    return denied("DEVICE_VERSION_CONFLICT");
  }
  if (!Number.isSafeInteger(command.at) || command.at < 0 ||
      typeof command.reason !== "string" || command.reason.trim().length < 8 || command.reason.length > 500) {
    return denied("DEVICE_TRANSITION_METADATA_INVALID");
  }
  if (command.actorId === device.subjectId && (command.action === "approve" || command.action === "reactivate")) {
    return denied("DEVICE_INDEPENDENT_APPROVAL_REQUIRED");
  }

  let next: RegisteredDevice;
  switch (command.action) {
    case "approve":
      if (device.status !== "pending") return denied("DEVICE_NOT_PENDING");
      next = { ...device, status: "active", approvedBy: command.actorId, approvedAt: command.at, version: device.version + 1 };
      break;
    case "suspend":
      if (device.status !== "active") return denied("DEVICE_NOT_ACTIVE");
      next = { ...device, status: "suspended", suspendedBy: command.actorId, suspendedAt: command.at, version: device.version + 1 };
      break;
    case "reactivate":
      if (device.status !== "suspended") return denied("DEVICE_NOT_SUSPENDED");
      next = { ...device, status: "active", approvedBy: command.actorId, approvedAt: command.at, version: device.version + 1 };
      break;
    case "revoke":
      if (device.status === "revoked") return denied("DEVICE_ALREADY_REVOKED");
      next = { ...device, status: "revoked", revokedBy: command.actorId, revokedAt: command.at, version: device.version + 1 };
      break;
    default:
      return denied("DEVICE_ACTION_UNSUPPORTED");
  }
  return { allowed: true, code: "DEVICE_TRANSITION_ALLOWED", device: next };
}
