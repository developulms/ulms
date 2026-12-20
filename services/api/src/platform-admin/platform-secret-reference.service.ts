import { BadRequestException, Injectable } from "@nestjs/common";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { PlatformConfigurationRegistryService, PlatformConfigurationScope } from "./platform-configuration-registry.service";

export type ManagedSecretProvider = "vault" | "secret-manager";
export interface ManagedSecretReference {
  secretRef: string;
  provider: ManagedSecretProvider;
  purpose: string;
  rotationIntervalDays: number;
}

const KEY = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;
const PURPOSE = /^[A-Za-z0-9][A-Za-z0-9 .,:;()/_-]{2,159}$/;

export function normalizeManagedSecretReference(value: unknown): ManagedSecretReference {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new BadRequestException("Managed credential metadata must be an object.");
  }
  const input = value as Record<string, unknown>;
  const allowed = new Set(["secretRef", "provider", "purpose", "rotationIntervalDays"]);
  if (Object.keys(input).some((key) => !allowed.has(key)) ||
      [...allowed].some((key) => !Object.prototype.hasOwnProperty.call(input, key))) {
    throw new BadRequestException("Managed credential metadata must contain exactly secretRef, provider, purpose and rotationIntervalDays.");
  }
  if (typeof input.secretRef !== "string" || input.secretRef.length > 490 ||
      !/^vault:\/\/[A-Za-z0-9._/-]{1,480}$/.test(input.secretRef) &&
      !/^secret:\/\/[A-Za-z0-9._/-]{1,480}$/.test(input.secretRef)) {
    throw new BadRequestException("Credential material must be represented by an approved vault:// or secret:// reference; raw secret values are forbidden.");
  }
  if (input.provider !== "vault" && input.provider !== "secret-manager") {
    throw new BadRequestException("Credential provider must be vault or secret-manager.");
  }
  if ((input.provider === "vault") !== input.secretRef.startsWith("vault://")) {
    throw new BadRequestException("Credential provider and managed reference scheme must match.");
  }
  if (typeof input.purpose !== "string" || input.purpose !== input.purpose.trim() || !PURPOSE.test(input.purpose)) {
    throw new BadRequestException("Credential purpose must be a concise, human-readable description.");
  }
  if (!Number.isInteger(input.rotationIntervalDays) || (input.rotationIntervalDays as number) < 1 ||
      (input.rotationIntervalDays as number) > 365) {
    throw new BadRequestException("Credential rotation interval must be between 1 and 365 days.");
  }
  return {
    secretRef: input.secretRef,
    provider: input.provider,
    purpose: input.purpose,
    rotationIntervalDays: input.rotationIntervalDays as number
  };
}

@Injectable()
export class PlatformSecretReferenceService {
  constructor(private readonly configurations: PlatformConfigurationRegistryService) {}

  async publish(input: {
    principal: UlmsAuthenticatedPrincipal | undefined;
    requestId?: string;
    scope: PlatformConfigurationScope;
    tenantId: string | null;
    credentialKey: unknown;
    value: unknown;
    reason: unknown;
  }) {
    if (typeof input.credentialKey !== "string" || input.credentialKey.length < 3 ||
        input.credentialKey.length > 120 || !KEY.test(input.credentialKey)) {
      throw new BadRequestException("A canonical lowercase credential key is required.");
    }
    const value = normalizeManagedSecretReference(input.value);
    const result = await this.configurations.publish({
      principal: input.principal, requestId: input.requestId,
      scope: input.scope, tenantId: input.tenantId,
      key: `secrets.${input.credentialKey}`, value, reason: input.reason
    });
    return {
      scope: result.scope, tenantId: result.tenantId,
      credentialKey: input.credentialKey, version: result.version,
      provider: value.provider, purpose: value.purpose,
      rotationIntervalDays: value.rotationIntervalDays,
      createdAt: result.createdAt
    };
  }

  async read(input: {
    principal: UlmsAuthenticatedPrincipal | undefined;
    requestId?: string;
    scope: PlatformConfigurationScope;
    tenantId: string | null;
    credentialKey: unknown;
  }) {
    if (typeof input.credentialKey !== "string" || input.credentialKey.length < 3 ||
        input.credentialKey.length > 120 || !KEY.test(input.credentialKey)) {
      throw new BadRequestException("A canonical lowercase credential key is required.");
    }
    const record = await this.configurations.readCurrent({
      principal: input.principal, requestId: input.requestId,
      scope: input.scope, tenantId: input.tenantId,
      key: `secrets.${input.credentialKey}`
    });
    if (!record) return null;
    const value = normalizeManagedSecretReference(record.value);
    // Never return the reference itself or any credential material to the MAC client.
    return {
      scope: record.scope, tenantId: record.tenantId, credentialKey: input.credentialKey,
      version: record.version, provider: value.provider, purpose: value.purpose,
      rotationIntervalDays: value.rotationIntervalDays, createdAt: record.createdAt
    };
  }
}
