import { BadRequestException, Injectable } from "@nestjs/common";
import { createHash } from "node:crypto";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { PlatformConfigurationRegistryService, PlatformConfigurationScope } from "./platform-configuration-registry.service";

export interface PlatformFeatureFlag {
  enabled: boolean;
  rolloutPercentage: number;
  description: string;
}

const FLAG_KEY = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;
const FLAG_FIELDS = new Set(["enabled", "rolloutPercentage", "description"]);

export function normalizePlatformFeatureFlag(value: unknown): PlatformFeatureFlag {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new BadRequestException("Feature flag settings must be a JSON object.");
  }
  const input = value as Record<string, unknown>;
  if (Object.keys(input).some((key) => !FLAG_FIELDS.has(key)) ||
      [...FLAG_FIELDS].some((key) => !Object.prototype.hasOwnProperty.call(input, key))) {
    throw new BadRequestException("Feature flag settings must contain exactly enabled, rolloutPercentage and description.");
  }
  if (typeof input.enabled !== "boolean") {
    throw new BadRequestException("Feature flag enabled must be a boolean.");
  }
  if (!Number.isInteger(input.rolloutPercentage) ||
      (input.rolloutPercentage as number) < 0 || (input.rolloutPercentage as number) > 100) {
    throw new BadRequestException("Feature flag rolloutPercentage must be an integer from 0 to 100.");
  }
  if (typeof input.description !== "string" || input.description !== input.description.trim() ||
      input.description.length < 3 || input.description.length > 240) {
    throw new BadRequestException("Feature flag description must be a trimmed string between 3 and 240 characters.");
  }
  return {
    enabled: input.enabled,
    rolloutPercentage: input.rolloutPercentage as number,
    description: input.description
  };
}

@Injectable()
export class PlatformFeatureFlagService {
  constructor(private readonly configurations: PlatformConfigurationRegistryService) {}

  async publish(input: {
    principal: UlmsAuthenticatedPrincipal | undefined;
    requestId?: string;
    scope: PlatformConfigurationScope;
    tenantId: string | null;
    flagKey: unknown;
    value: unknown;
    reason: unknown;
  }) {
    if (typeof input.flagKey !== "string" || input.flagKey.length < 3 ||
        input.flagKey.length > 120 || !FLAG_KEY.test(input.flagKey)) {
      throw new BadRequestException("A canonical lowercase feature flag key is required.");
    }
    const value = normalizePlatformFeatureFlag(input.value);
    const result = await this.configurations.publish({
      principal: input.principal,
      requestId: input.requestId,
      scope: input.scope,
      tenantId: input.tenantId,
      key: `features.${input.flagKey}`,
      value,
      reason: input.reason
    });
    return { scope: result.scope, tenantId: result.tenantId, flagKey: input.flagKey, version: result.version, createdAt: result.createdAt };
  }

  async evaluate(input: {
    principal: UlmsAuthenticatedPrincipal | undefined;
    requestId?: string;
    flagKey: unknown;
    tenantId: unknown;
    subjectId: unknown;
  }): Promise<{ flagKey: string; enabled: boolean; bucket: number; rolloutPercentage: number; source: "tenant" | "platform" | "default" }> {
    if (typeof input.flagKey !== "string" || input.flagKey.length < 3 ||
        input.flagKey.length > 120 || !FLAG_KEY.test(input.flagKey)) {
      throw new BadRequestException("A canonical lowercase feature flag key is required.");
    }
    if (typeof input.subjectId !== "string" || !input.subjectId.trim() || input.subjectId.length > 256) {
      throw new BadRequestException("A bounded subject identifier is required for deterministic evaluation.");
    }
    let record: Awaited<ReturnType<PlatformConfigurationRegistryService["readCurrent"]>> = null;
    let source: "tenant" | "platform" | "default" = "default";
    if (input.tenantId !== null && input.tenantId !== undefined) {
      if (typeof input.tenantId !== "string" || input.tenantId.length < 2 || input.tenantId.length > 80) {
        throw new BadRequestException("A valid tenant identifier is required.");
      }
      record = await this.configurations.readCurrent({
        principal: input.principal, requestId: input.requestId,
        scope: "tenant", tenantId: input.tenantId, key: `features.${input.flagKey}`
      });
      if (record) source = "tenant";
    }
    if (!record) {
      record = await this.configurations.readCurrent({
        principal: input.principal, requestId: input.requestId,
        scope: "platform", tenantId: null, key: `features.${input.flagKey}`
      });
      if (record) source = "platform";
    }
    const value = record ? normalizePlatformFeatureFlag(record.value) : null;
    const digest = createHash("sha256").update(`${input.flagKey}:${input.subjectId}`, "utf8").digest();
    const bucket = digest.readUInt32BE(0) % 100;
    const rolloutPercentage = value?.rolloutPercentage ?? 0;
    return {
      flagKey: input.flagKey,
      enabled: Boolean(value?.enabled && bucket < rolloutPercentage),
      bucket,
      rolloutPercentage,
      source
    };
  }
}
