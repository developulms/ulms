import { ForbiddenException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import { MongoService } from "../database/mongo.service";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { evaluatePlatformAdminStepUp } from "./platform-admin-step-up";
import { PlatformAdminGrantInventoryRepository } from "./platform-admin-grant-inventory.repository";

const MAX_PAGE_SIZE = 100;
const MAX_OFFSET = 10_000;

function pageNumber(value: unknown, fallback: number, maximum: number): number {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^(0|[1-9]\d{0,5})$/.test(value)) {
    throw new ForbiddenException("Invalid grant inventory pagination.");
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed > maximum) {
    throw new ForbiddenException("Grant inventory pagination exceeds the allowed range.");
  }
  return parsed;
}

@Injectable()
export class PlatformAdminGrantInventoryService {
  constructor(
    private readonly mongo: MongoService,
    private readonly repository: PlatformAdminGrantInventoryRepository
  ) {}

  async list(input: {
    principal: UlmsAuthenticatedPrincipal | undefined;
    requestId?: string;
    limit?: unknown;
    offset?: unknown;
  }): Promise<{ items: PlatformAdminGrantInventoryRecord[]; limit: number; offset: number }> {
    const actorId = input.principal?.subjectId;
    if (typeof actorId !== "string" || !actorId.trim() || actorId.length > 256) {
      throw new ForbiddenException("A verified platform administrator identity is required.");
    }

    const limit = pageNumber(input.limit, 50, MAX_PAGE_SIZE);
    const offset = pageNumber(input.offset, 0, MAX_OFFSET);
    if (limit < 1) throw new ForbiddenException("Grant inventory page size must be at least one.");
    const now = new Date();
    const stepUp = evaluatePlatformAdminStepUp({
      principal: input.principal,
      requiredAcr: process.env.OIDC_PLATFORM_ADMIN_ACR,
      maxAgeSeconds: Number(process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS ?? 300),
      now
    });

    let result: { hasGrant: boolean; items: PlatformAdminGrantInventoryRecord[] };
    try {
      result = await this.mongo.withTransaction(async (session) => {
        const hasGrant = stepUp.allowed &&
          await this.repository.hasActiveGrant(actorId, now, session);
        const items = hasGrant ? await this.repository.list(offset, limit, session) : [];
        const requestId = typeof input.requestId === "string" &&
          input.requestId.length > 0 && input.requestId.length <= 128 &&
          input.requestId === input.requestId.trim() ? input.requestId : undefined;
        const payload = {
          _id: randomUUID(),
          schemaVersion: 1 as const,
          eventId: randomUUID(),
          occurredAt: now,
          actorType: "platform-admin",
          action: "platform.admin_action" as const,
          outcome: hasGrant ? "SUCCESS" as const : "DENIED" as const,
          actorId,
          resourceType: "platform_admin_grant_inventory",
          resourceId: "platform-admin-grant-inventory",
          correlationId: requestId ?? randomUUID(),
          operation: "platform.grant.read" as const,
          targetType: "identity" as const,
          targetId: "platform-admin-grant-inventory" as const,
          ...(requestId ? { requestId } : {})
        };
        const canonical = JSON.stringify({
          _id: payload._id,
          schemaVersion: payload.schemaVersion,
          eventId: payload.eventId,
          occurredAt: now.toISOString(),
          actorType: payload.actorType,
          action: payload.action,
          outcome: payload.outcome,
          actorId: payload.actorId,
          resourceType: payload.resourceType,
          resourceId: payload.resourceId,
          correlationId: payload.correlationId,
          ...(requestId ? { requestId } : {}),
          operation: payload.operation,
          targetType: payload.targetType,
          targetId: payload.targetId
        });
        const integrityHash = createHash("sha256").update(canonical, "utf8").digest("hex");
        await this.repository.appendAudit({ ...payload, integrityHash }, session);
        return { hasGrant, items };
      });
    } catch {
      throw new ServiceUnavailableException("Platform grant inventory or audit evidence is unavailable.");
    }

    if (!result.hasGrant) {
      throw new ForbiddenException("Platform grant inventory access is not authorized.");
    }
    return { items: result.items, limit, offset };
  }
}

export interface PlatformAdminGrantInventoryRecord {
  readonly actorId: string;
  readonly permission: string;
  readonly status: "ACTIVE" | "SUSPENDED" | "REVOKED";
  readonly validFrom: Date;
  readonly validUntil: Date;
  readonly grantedBy: string;
  readonly grantReference: string;
}
