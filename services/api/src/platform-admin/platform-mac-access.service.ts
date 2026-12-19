import { ForbiddenException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import { MongoService } from "../database/mongo.service";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { evaluatePlatformAdminStepUp } from "./platform-admin-step-up";
import { PlatformAuditReadRepository } from "./platform-audit-read.repository";

const HOSTING_PERMISSION = "platform.hosting.manage";

@Injectable()
export class PlatformMacAccessService {
  constructor(
    private readonly mongo: MongoService,
    private readonly audit: PlatformAuditReadRepository
  ) {}

  async authorizeHosting(input: {
    principal: UlmsAuthenticatedPrincipal | undefined;
    requestId?: string;
  }): Promise<{ authorized: true }> {
    const actorId = input.principal?.subjectId;
    if (typeof actorId !== "string" || !actorId.trim() || actorId.length > 256) {
      throw new ForbiddenException("A verified platform administrator identity is required.");
    }

    const now = new Date();
    const stepUp = evaluatePlatformAdminStepUp({
      principal: input.principal,
      requiredAcr: process.env.OIDC_PLATFORM_ADMIN_ACR,
      maxAgeSeconds: Number(process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS ?? 300),
      now
    });

    let authorized: boolean;
    try {
      authorized = await this.mongo.withTransaction(async (session) => {
        const allowed = stepUp.allowed &&
          await this.audit.hasGrant(actorId, HOSTING_PERMISSION, now, session);
        const requestId = typeof input.requestId === "string" &&
          input.requestId.length > 0 && input.requestId.length <= 128 &&
          input.requestId === input.requestId.trim() ? input.requestId : undefined;
        const payload = {
          _id: randomUUID(),
          schemaVersion: 1 as const,
          eventId: randomUUID(),
          occurredAt: now,
          actorType: "platform-admin",
          action: "platform.admin_action",
          outcome: allowed ? "SUCCESS" : "DENIED",
          actorId,
          resourceType: "platform_workspace",
          resourceId: "cloud-hosting",
          correlationId: requestId ?? randomUUID(),
          ...(requestId ? { requestId } : {}),
          operation: "platform.hosting.access",
          targetType: "platform",
          targetId: "cloud-hosting"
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
        await this.audit.appendAudit({ ...payload, integrityHash }, session);
        return allowed;
      });
    } catch {
      throw new ServiceUnavailableException("Platform authorization or audit evidence is unavailable.");
    }

    if (!authorized) {
      throw new ForbiddenException("Cloud and hosting workspace access is not authorized.");
    }
    return { authorized: true };
  }
}
