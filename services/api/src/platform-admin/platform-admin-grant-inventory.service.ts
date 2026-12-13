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
    const now = new Date();
    const policy = {
      requiredAcr: process.env.OIDC_PLATFORM_ADMIN_ACR,
      maxAgeSeconds: Number(process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS ?? 300)
    };
    const stepUp = evaluatePlatformAdminStepUp({
      principal: input.principal,
      requiredAcr: policy.requiredAcr,
      maxAgeSeconds: policy.maxAgeSeconds,
      now
    });

    try {
      return await this.mongo.withTransaction(async (session) => {
        const hasGrant = stepUp.allowed &&
          await this.repository.hasActiveGrant(actorId, now, session);
        const items = hasGrant ? await this.repository.list(offset, limit, session) : [];
        const requestId = typeof input.requestId === "string" &&
          input.requestId.length > 0 && input.requestId.length <= 128 &&
          input.requestId === input.requestId.trim() ? input.requestId : undefined;
        const event = {
          schemaVersion: 1 as const,
          eventId: randomUUID(),
          occurredAt: now,
          actorId,
          operation: "platform.grant.read" as const,
          targetType: "identity" as const,
          targetId: "platform-admin-grant-inventory" as const,
          outcome: hasGrant ? "SUCCESS" as const : "DENIED" as const,
          ...(requestId ? { requestId } : {})
        };
        const integrityHash = createHash("sha256")
          .update(JSON.stringify({
            ...event,
            occurredAt: now.toISOString()
          }), "utf8")
          .digest("hex");
        await this.repository.appendAudit({ ...event, integrityHash }, session);
        if (!hasGrant) {
          throw new ForbiddenException("Platform grant inventory access is not authorized.");
        }
        return { items, limit, offset };
      });
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      throw new ServiceUnavailableException("Platform grant inventory or audit evidence is unavailable.");
    }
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
