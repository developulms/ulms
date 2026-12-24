import { Inject, Injectable, UnauthorizedException, ForbiddenException } from "@nestjs/common";
import { AsyncLocalStorage } from "node:async_hooks";
import {
  SystemWorkerIdentity,
  TRUSTED_SYSTEM_WORKER_VERIFIER,
  TrustedSystemWorkerCredentialVerifier
} from "./system-worker.types";

const MAX_IDENTIFIER_LENGTH = 128;
const MAX_CREDENTIAL_LENGTH = 8192;
const MAX_PERMISSIONS = 100;
const MAX_LIFETIME_MS = 15 * 60 * 1000;
const CLOCK_SKEW_MS = 30 * 1000;

function ownDataValue(value: unknown, key: string): unknown {
  if (!value || typeof value !== "object") return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")
    ? descriptor.value
    : undefined;
}

function isIdentifier(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 &&
    value.length <= MAX_IDENTIFIER_LENGTH && value === value.trim();
}

function snapshotPermissions(value: unknown): readonly string[] | null {
  try {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) return null;
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    if (!lengthDescriptor || !Object.prototype.hasOwnProperty.call(lengthDescriptor, "value") ||
        !Number.isSafeInteger(lengthDescriptor.value) || lengthDescriptor.value < 1 ||
        lengthDescriptor.value > MAX_PERMISSIONS) return null;
    const length = lengthDescriptor.value as number;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== length + 1 ||
        keys.some((key) => key !== "length" &&
          (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= length))) return null;
    const result: string[] = [];
    const seen = new Set<string>();
    for (let index = 0; index < length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || descriptor.enumerable !== true ||
          !Object.prototype.hasOwnProperty.call(descriptor, "value")) return null;
      const permission: unknown = descriptor.value;
      if (!isIdentifier(permission) || seen.has(permission)) return null;
      seen.add(permission);
      result.push(permission);
    }
    return Object.freeze(result);
  } catch {
    return null;
  }
}

function snapshotIdentity(value: unknown, now: number): SystemWorkerIdentity | null {
  try {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const keys = Reflect.ownKeys(value);
    const allowed = new Set(["workerId", "audience", "correlationId", "issuedAt", "expiresAt", "permissions"]);
    if (keys.length !== allowed.size || keys.some((key) => typeof key !== "string" || !allowed.has(key))) return null;
    for (const key of keys as string[]) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || descriptor.enumerable !== true ||
          !Object.prototype.hasOwnProperty.call(descriptor, "value")) return null;
    }

    const workerId = ownDataValue(value, "workerId");
    const audience = ownDataValue(value, "audience");
    const correlationId = ownDataValue(value, "correlationId");
    const issuedAt = ownDataValue(value, "issuedAt");
    const expiresAt = ownDataValue(value, "expiresAt");
    const permissions = snapshotPermissions(ownDataValue(value, "permissions"));

    if (
      !isIdentifier(workerId) ||
      audience !== "ulms-system-worker" ||
      !isIdentifier(correlationId) ||
      !Number.isSafeInteger(issuedAt) ||
      !Number.isSafeInteger(expiresAt) ||
      (issuedAt as number) > now + CLOCK_SKEW_MS ||
      (expiresAt as number) <= now ||
      (expiresAt as number) <= (issuedAt as number) ||
      (expiresAt as number) - (issuedAt as number) > MAX_LIFETIME_MS ||
      !permissions
    ) return null;

    return Object.freeze({
      workerId,
      audience,
      correlationId,
      issuedAt: issuedAt as number,
      expiresAt: expiresAt as number,
      permissions
    });
  } catch {
    return null;
  }
}

@Injectable()
export class SystemWorkerContextService {
  private readonly storage = new AsyncLocalStorage<SystemWorkerIdentity>();

  constructor(
    @Inject(TRUSTED_SYSTEM_WORKER_VERIFIER)
    private readonly verifier: TrustedSystemWorkerCredentialVerifier
  ) {}

  async runVerified<T>(credential: string, callback: (identity: SystemWorkerIdentity) => T | Promise<T>): Promise<T> {
    if (typeof credential !== "string" || !credential.trim() ||
        credential.length > MAX_CREDENTIAL_LENGTH || credential !== credential.trim()) {
      throw new UnauthorizedException("A valid system-worker credential is required.");
    }

    let resolved: unknown | null;
    try {
      resolved = await this.verifier.verify(credential);
    } catch {
      throw new UnauthorizedException("The system-worker credential could not be authenticated.");
    }
    const identity = snapshotIdentity(resolved, Date.now());
    if (!identity) {
      throw new UnauthorizedException("The system-worker credential could not be authenticated.");
    }
    return this.storage.run(identity, () => callback(identity));
  }

  current(): SystemWorkerIdentity | undefined {
    return this.storage.getStore();
  }

  require(): SystemWorkerIdentity {
    const identity = this.current();
    if (!identity) throw new ForbiddenException("A verified system-worker identity is required.");
    if (identity.expiresAt <= Date.now()) {
      throw new UnauthorizedException("The verified system-worker credential has expired.");
    }
    return identity;
  }

  assertPermission(permission: string): void {
    if (!isIdentifier(permission) || !this.require().permissions.includes(permission)) {
      throw new ForbiddenException("The system worker lacks the required permission.");
    }
  }
}
