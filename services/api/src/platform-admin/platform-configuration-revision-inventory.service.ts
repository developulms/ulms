import { ForbiddenException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import { Document } from "mongodb";
import { MongoService } from "../database/mongo.service";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { evaluatePlatformAdminStepUp } from "./platform-admin-step-up";
import { PlatformAuditReadRepository } from "./platform-audit-read.repository";

const MAX_PAGE_SIZE = 100;
const MAX_OFFSET = 10000;
const CONFIG_KEY = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;

interface PlatformConfigurationRevisionRecord extends Document {
  readonly _id: string;
  readonly configKey: string;
  readonly revision: number;
  readonly isCurrent: boolean;
  readonly createdBy: string;
  readonly changeReason: string;
  readonly createdAt: Date;
}

function boundedNumber(value: unknown, fallback: number, maximum: number): number {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^(0|[1-9]\d{0,5})$/.test(value)) {
    throw new ForbiddenException("Invalid platform configuration pagination.");
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed > maximum) {
    throw new ForbiddenException("Platform configuration pagination exceeds the allowed range.");
  }
  return parsed;
}

@Injectable()
export class PlatformConfigurationRevisionInventoryService {
  constructor(
    private readonly mongo: MongoService,
    private readonly audit: PlatformAuditReadRepository
  ) {}

  async list(input: {
    principal: UlmsAuthenticatedPrincipal | undefined;
    requestId?: string;
    configKey?: unknown;
    limit?: unknown;
    offset?: unknown;
  }): Promise<{ items: Array<{ revisionId: string; configKey: string; revision: number; isCurrent: boolean; createdBy: string; changeReason: string; createdAt: string }>; limit: number; offset: number }> {
    const actorId = input.principal?.subjectId;
    if (typeof actorId !== "string" || !actorId.trim() || actorId.length > 256) {
      throw new ForbiddenException("A verified platform administrator identity is required.");
    }
    if (input.configKey !== undefined && (typeof input.configKey !== "string" || !CONFIG_KEY.test(input.configKey))) {
      throw new ForbiddenException("Invalid platform configuration key.");
    }
    const limit = boundedNumber(input.limit, 50, MAX_PAGE_SIZE);
    const offset = boundedNumber(input.offset, 0, MAX_OFFSET);
    if (limit < 1) throw new ForbiddenException("Platform configuration page size must be at least one.");

    const now = new Date();
    const stepUp = evaluatePlatformAdminStepUp({
      principal: input.principal,
      requiredAcr: process.env.OIDC_PLATFORM_ADMIN_ACR,
      maxAgeSeconds: Number(process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS ?? 300),
      now
    });
    let result: { authorized: boolean; items: Array<{ _id: string; configKey: string; revision: number; isCurrent: boolean; createdBy: string; changeReason: string; createdAt: Date }> };
    try {
      result = await this.mongo.withTransaction(async (session) => {
        const authorized = stepUp.allowed && await this.audit.hasGrant(actorId, "platform.configuration.manage", now, session);
        const items = authorized ? await this.mongo.db.collection<PlatformConfigurationRevisionRecord>("platform_configurations").find({
          scope: "platform",
          tenantId: null,
          ...(input.configKey ? { configKey: input.configKey } : {})
        }, {
          session,
          projection: { _id: 1, configKey: 1, revision: 1, isCurrent: 1, createdBy: 1, changeReason: 1, createdAt: 1 }
        }).sort({ createdAt: -1, _id: -1 }).skip(offset).limit(limit).toArray() : [];
        const requestId = typeof input.requestId === "string" && input.requestId.length > 0 &&
          input.requestId.length <= 128 && input.requestId === input.requestId.trim() ? input.requestId : undefined;
        const payload = {
          _id: randomUUID(), schemaVersion: 1 as const, eventId: randomUUID(), occurredAt: now,
          actorType: "platform-admin", action: "platform.admin_action",
          outcome: authorized ? "SUCCESS" : "DENIED", actorId,
          resourceType: "platform_configurations", resourceId: input.configKey ?? "platform-configurations",
          correlationId: requestId ?? randomUUID(),
          ...(requestId ? { requestId } : {}),
          operation: "platform.configuration.revisions.read", targetType: "platform",
          targetId: input.configKey ?? "platform-configurations"
        };
        const canonical = JSON.stringify({
          _id: payload._id, schemaVersion: payload.schemaVersion, eventId: payload.eventId,
          occurredAt: now.toISOString(), actorType: payload.actorType, action: payload.action,
          outcome: payload.outcome, actorId: payload.actorId, resourceType: payload.resourceType,
          resourceId: payload.resourceId, correlationId: payload.correlationId,
          ...(requestId ? { requestId } : {}), operation: payload.operation,
          targetType: payload.targetType, targetId: payload.targetId
        });
        const integrityHash = createHash("sha256").update(canonical, "utf8").digest("hex");
        await this.audit.appendAudit({ ...payload, integrityHash }, session);
        return { authorized, items };
      });
    } catch {
      throw new ServiceUnavailableException("Platform configuration inventory or audit evidence is unavailable.");
    }
    if (!result.authorized) throw new ForbiddenException("Platform configuration inventory access is not authorized.");
    return {
      items: result.items.map(item => ({
        revisionId: item._id, configKey: item.configKey, revision: item.revision,
        isCurrent: item.isCurrent, createdBy: item.createdBy,
        changeReason: item.changeReason, createdAt: item.createdAt.toISOString()
      })),
      limit, offset
    };
  }
}
