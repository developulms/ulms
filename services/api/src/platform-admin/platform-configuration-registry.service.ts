import { BadRequestException, ConflictException, ForbiddenException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import { ClientSession, Document } from "mongodb";
import { MongoService } from "../database/mongo.service";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { evaluatePlatformAdminStepUp } from "./platform-admin-step-up";
import { PlatformAuditReadRepository } from "./platform-audit-read.repository";

export type PlatformConfigurationScope = "platform" | "tenant";

export interface NormalizedPlatformConfiguration {
  scope: PlatformConfigurationScope;
  tenantId: string | null;
  key: string;
  value: Record<string, unknown>;
  reason: string;
}

const CONFIG_KEY = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;
const TENANT_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FORBIDDEN_VALUE_KEYS = new Set(["secret", "password", "token", "privatekey", "apikey", "clientsecret"]);

function assertJsonValue(value: unknown, depth = 0, seen = new WeakSet<object>()): void {
  if (depth > 12) throw new BadRequestException("Configuration nesting exceeds the supported depth.");
  if (value === null || typeof value === "string" || typeof value === "boolean") return;
  if (typeof value === "number" && Number.isFinite(value)) return;
  if (typeof value !== "object") throw new BadRequestException("Configuration values must contain only JSON data.");
  if (seen.has(value)) throw new BadRequestException("Configuration values cannot contain cycles.");
  seen.add(value);
  if (Array.isArray(value)) {
    if (Object.getPrototypeOf(value) !== Array.prototype || Reflect.ownKeys(value).length !== value.length + 1) {
      throw new BadRequestException("Configuration arrays must be dense JSON arrays.");
    }
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || descriptor.enumerable !== true || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
        throw new BadRequestException("Configuration arrays cannot contain accessors or sparse entries.");
      }
      assertJsonValue(descriptor.value, depth + 1, seen);
    }
    seen.delete(value);
    return;
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new BadRequestException("Configuration objects must be plain JSON objects.");
  }
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== "string") throw new BadRequestException("Configuration objects cannot contain symbol keys.");
    if (key.startsWith("$") || key.includes(".") || ["__proto__", "prototype", "constructor"].includes(key)) {
      throw new BadRequestException("Configuration object keys cannot use MongoDB operators, dotted paths or prototype-sensitive names.");
    }
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || descriptor.enumerable !== true || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
      throw new BadRequestException("Configuration objects cannot contain accessors or hidden properties.");
    }
    if (FORBIDDEN_VALUE_KEYS.has(key.replace(/[-_]/g, "").toLowerCase())) {
      throw new BadRequestException("Secret material is not accepted; store a managed secret reference instead.");
    }
    assertJsonValue(descriptor.value, depth + 1, seen);
  }
  seen.delete(value);
}

function rejectSecretMaterial(value: unknown, depth = 0): void {
  if (depth > 12) throw new BadRequestException("Configuration nesting exceeds the supported depth.");
  if (Array.isArray(value)) {
    for (const item of value) rejectSecretMaterial(item, depth + 1);
    return;
  }
  if (!value || typeof value !== "object") return;
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_VALUE_KEYS.has(key.replace(/[-_]/g, "").toLowerCase())) {
      throw new BadRequestException("Secret material is not accepted; store a managed secret reference instead.");
    }
    rejectSecretMaterial(nested, depth + 1);
  }
}

export function normalizePlatformConfigurationInput(input: {
  scope: unknown; tenantId: unknown; key: unknown; value: unknown; reason: unknown;
}): NormalizedPlatformConfiguration {
  if (input.scope !== "platform" && input.scope !== "tenant") {
    throw new BadRequestException("Configuration scope must be platform or tenant.");
  }
  let tenantId: string | null = null;
  if (input.scope === "tenant") {
    if (typeof input.tenantId !== "string" || input.tenantId.length < 2 ||
        input.tenantId.length > 80 || !TENANT_SLUG.test(input.tenantId)) {
      throw new BadRequestException("A valid tenant slug is required for tenant-scoped configuration.");
    }
    tenantId = input.tenantId;
  } else if (input.tenantId !== null && input.tenantId !== undefined) {
    throw new BadRequestException("Platform-scoped configuration cannot include a tenant identifier.");
  }
  if (typeof input.key !== "string" || input.key.length < 3 || input.key.length > 160 || !CONFIG_KEY.test(input.key)) {
    throw new BadRequestException("Configuration keys must be canonical lowercase dotted or hyphenated identifiers.");
  }
  if (!input.value || typeof input.value !== "object" || Array.isArray(input.value)) {
    throw new BadRequestException("Configuration value must be a JSON object.");
  }
  assertJsonValue(input.value);
  let serialized: string;
  try {
    serialized = JSON.stringify(input.value);
  } catch {
    throw new BadRequestException("Configuration value must be valid JSON data.");
  }
  if (typeof serialized !== "string" || Buffer.byteLength(serialized, "utf8") > 16_384) {
    throw new BadRequestException("Configuration value exceeds the 16 KiB limit.");
  }
  const value = JSON.parse(serialized) as Record<string, unknown>;
  rejectSecretMaterial(value);
  if (typeof input.reason !== "string" || input.reason !== input.reason.trim() ||
      input.reason.length < 8 || input.reason.length > 500) {
    throw new BadRequestException("A trimmed change reason between 8 and 500 characters is required.");
  }
  return { scope: input.scope, tenantId, key: input.key, value, reason: input.reason };
}

@Injectable()
export class PlatformConfigurationRegistryService {
  constructor(
    private readonly mongo: MongoService,
    private readonly audit: PlatformAuditReadRepository
  ) {}


  async readCurrent(input: {
    principal: UlmsAuthenticatedPrincipal | undefined;
    requestId?: string;
    scope: unknown;
    tenantId: unknown;
    key: unknown;
  }): Promise<{ scope: PlatformConfigurationScope; tenantId: string | null; key: string; version: number; value: Record<string, unknown>; createdAt: string } | null> {
    const actorId = input.principal?.subjectId;
    if (typeof actorId !== "string" || !actorId.trim() || actorId.length > 256) {
      throw new ForbiddenException("A verified platform administrator identity is required.");
    }
    if (input.scope !== "platform" && input.scope !== "tenant") {
      throw new BadRequestException("Configuration scope must be platform or tenant.");
    }
    const tenantId = input.scope === "tenant" ? input.tenantId : null;
    if (input.scope === "tenant" && (typeof tenantId !== "string" || tenantId.length < 2 ||
        tenantId.length > 80 || !TENANT_SLUG.test(tenantId))) {
      throw new BadRequestException("A valid tenant slug is required for tenant-scoped configuration.");
    }
    if (input.scope === "platform" && input.tenantId !== null && input.tenantId !== undefined) {
      throw new BadRequestException("Platform-scoped configuration cannot include a tenant identifier.");
    }
    if (typeof input.key !== "string" || input.key.length < 3 || input.key.length > 160 || !CONFIG_KEY.test(input.key)) {
      throw new BadRequestException("A valid configuration key is required.");
    }
    const now = new Date();
    try {
      const outcome = await this.mongo.withTransaction(async (session: ClientSession) => {
        if (!await this.audit.hasGrant(actorId, "platform.configuration.read", now, session)) {
          const denied = {
            _id: randomUUID(), schemaVersion: 1, eventId: randomUUID(), occurredAt: now,
            actorType: "platform-admin", action: "platform.admin_action", outcome: "DENIED",
            actorId, resourceType: "platform-configuration", resourceId: input.key,
            correlationId: input.requestId ?? randomUUID(), operation: "platform.configuration.read",
            targetType: "platform-configuration", targetId: input.key,
            reasonCode: "PLATFORM_READ_GRANT_REQUIRED"
          };
          const integrityHash = createHash("sha256").update(JSON.stringify({ ...denied, occurredAt: now.toISOString() }), "utf8").digest("hex");
          await this.audit.appendAudit({ ...denied, integrityHash }, session);
          return { authorized: false as const, record: null };
        }
        const record = await this.mongo.db.collection<Document>("platform_configuration_versions").findOne(
          { scope: input.scope, tenantId, key: input.key, isCurrent: true },
          { session, projection: { scope: 1, tenantId: 1, key: 1, version: 1, value: 1, createdAt: 1 } }
        );
        const event = {
          _id: randomUUID(), schemaVersion: 1, eventId: randomUUID(), occurredAt: now,
          actorType: "platform-admin", action: "platform.admin_action", outcome: "SUCCESS",
          actorId, resourceType: "platform-configuration", resourceId: input.key,
          correlationId: input.requestId ?? randomUUID(), operation: "platform.configuration.read",
          targetType: "platform-configuration", targetId: input.key,
          reasonCode: "PLATFORM_CONFIGURATION_READ", scope: input.scope, tenantId,
          version: record?.version ?? null
        };
        const integrityHash = createHash("sha256").update(JSON.stringify({ ...event, occurredAt: now.toISOString() }), "utf8").digest("hex");
        await this.audit.appendAudit({ ...event, integrityHash }, session);
        return { authorized: true as const, record };
      });
      if (!outcome.authorized) throw new ForbiddenException("Platform configuration reading is not authorized.");
      if (!outcome.record) return null;
      return {
        scope: outcome.record.scope as PlatformConfigurationScope,
        tenantId: outcome.record.tenantId as string | null,
        key: outcome.record.key as string,
        version: outcome.record.version as number,
        value: outcome.record.value as Record<string, unknown>,
        createdAt: (outcome.record.createdAt as Date).toISOString()
      };
    } catch (error) {
      if (error instanceof BadRequestException || error instanceof ForbiddenException) throw error;
      throw new ServiceUnavailableException("Platform configuration or audit evidence is unavailable.");
    }
  }

  async publish(input: {
    principal: UlmsAuthenticatedPrincipal | undefined;
    requestId?: string;
    scope: unknown;
    tenantId: unknown;
    key: unknown;
    value: unknown;
    reason: unknown;
  }): Promise<{ scope: PlatformConfigurationScope; tenantId: string | null; key: string; version: number; createdAt: string }> {
    const actorId = input.principal?.subjectId;
    if (typeof actorId !== "string" || !actorId.trim() || actorId.length > 256) {
      throw new ForbiddenException("A verified platform administrator identity is required.");
    }
    const normalized = normalizePlatformConfigurationInput(input);
    const stepUp = evaluatePlatformAdminStepUp({
      principal: input.principal,
      requiredAcr: process.env.OIDC_PLATFORM_ADMIN_ACR,
      maxAgeSeconds: Number(process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS ?? 300)
    });
    const now = new Date();
    try {
      const outcome = await this.mongo.withTransaction(async (session: ClientSession) => {
        if (!stepUp.allowed || !await this.audit.hasGrant(actorId, "platform.configuration.manage", now, session)) {
          const denied = {
            _id: randomUUID(), schemaVersion: 1, eventId: randomUUID(), occurredAt: now,
            actorType: "platform-admin", action: "platform.admin_action", outcome: "DENIED",
            actorId, resourceType: "platform-configuration", resourceId: normalized.key,
            correlationId: input.requestId ?? randomUUID(), operation: "platform.configuration.publish",
            targetType: "platform-configuration", targetId: normalized.key,
            reasonCode: "PLATFORM_GRANT_OR_STEP_UP_REQUIRED"
          };
          const integrityHash = createHash("sha256").update(JSON.stringify({ ...denied, occurredAt: now.toISOString() }), "utf8").digest("hex");
          await this.audit.appendAudit({ ...denied, integrityHash }, session);
          return { authorized: false as const };
        }

        const collection = this.mongo.db.collection<Document>("platform_configuration_versions");
        const identity = { scope: normalized.scope, tenantId: normalized.tenantId, key: normalized.key };
        const latest = await collection.find(identity, { session, projection: { version: 1 } }).sort({ version: -1 }).limit(1).next();
        const version = Number(latest?.version ?? 0) + 1;
        if (!Number.isSafeInteger(version) || version < 1) throw new ConflictException("Configuration version cannot be advanced.");
        await collection.updateMany({ ...identity, isCurrent: true }, { $set: { isCurrent: false } }, { session });
        await collection.insertOne({
          ...identity, version, value: normalized.value, isCurrent: true,
          actorId, reason: normalized.reason, createdAt: now
        }, { session });

        const event = {
          _id: randomUUID(), schemaVersion: 1, eventId: randomUUID(), occurredAt: now,
          actorType: "platform-admin", action: "platform.admin_action", outcome: "SUCCESS",
          actorId, resourceType: "platform-configuration", resourceId: normalized.key,
          correlationId: input.requestId ?? randomUUID(), operation: "platform.configuration.publish",
          targetType: "platform-configuration", targetId: normalized.key,
          reasonCode: "PLATFORM_CONFIGURATION_VERSION_PUBLISHED", scope: normalized.scope,
          tenantId: normalized.tenantId, version, reason: normalized.reason
        };
        const integrityHash = createHash("sha256").update(JSON.stringify({ ...event, occurredAt: now.toISOString() }), "utf8").digest("hex");
        await this.audit.appendAudit({ ...event, integrityHash }, session);
        return { authorized: true as const, result: { scope: normalized.scope, tenantId: normalized.tenantId, key: normalized.key, version, createdAt: now.toISOString() } };
      });
      if (!outcome.authorized) throw new ForbiddenException("Platform configuration publishing is not authorized.");
      return outcome.result;
    } catch (error) {
      if (error instanceof BadRequestException || error instanceof ConflictException || error instanceof ForbiddenException) throw error;
      if (error && typeof error === "object" && "code" in error && error.code === 11000) {
        throw new ConflictException("A concurrent configuration version was published; retry against the latest version.");
      }
      throw new ServiceUnavailableException("Platform configuration and audit evidence could not be committed.");
    }
  }
}
