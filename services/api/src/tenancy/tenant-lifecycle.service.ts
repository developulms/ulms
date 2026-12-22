import { ConflictException, ForbiddenException, Injectable, NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import { MongoService } from "../database/mongo.service";
import { TenantRegistryLifecycleRepository } from "../platform-admin/tenant-registry-lifecycle.repository";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { evaluatePlatformAdminStepUp } from "../platform-admin/platform-admin-step-up";
import { PlatformAuditReadRepository } from "../platform-admin/platform-audit-read.repository";
import { resolveTenantLifecycleTransition, TenantLifecycleAction, TenantLifecycleStatus } from "./tenant-lifecycle-policy";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ACTIONS = new Set<TenantLifecycleAction>(["activate", "suspend", "reactivate", "archive"]);

@Injectable()
export class TenantLifecycleService {
  constructor(
    private readonly mongo: MongoService,
    private readonly tenants: TenantRegistryLifecycleRepository,
    private readonly audit: PlatformAuditReadRepository
  ) {}

  async transition(input: {
    principal: UlmsAuthenticatedPrincipal | undefined;
    requestId?: string;
    slug: unknown;
    action: unknown;
    reason?: unknown;
    expectedUpdatedAt: unknown;
  }): Promise<{ tenantSlug: string; previousStatus: TenantLifecycleStatus; status: TenantLifecycleStatus; updatedAt: string }> {
    const actorId = input.principal?.subjectId;
    if (typeof actorId !== "string" || !actorId.trim() || actorId.length > 256) {
      throw new ForbiddenException("A verified platform administrator identity is required.");
    }
    if (typeof input.slug !== "string" || input.slug.length < 2 || input.slug.length > 80 || !SLUG.test(input.slug)) {
      throw new ConflictException("A valid tenant slug is required.");
    }
    if (typeof input.action !== "string" || !ACTIONS.has(input.action as TenantLifecycleAction)) {
      throw new ConflictException("A valid tenant lifecycle action is required.");
    }
    if (input.expectedUpdatedAt === undefined || typeof input.expectedUpdatedAt !== "string" ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(input.expectedUpdatedAt)) {
      throw new ConflictException("A canonical expectedUpdatedAt timestamp is required for concurrency control.");
    }
    const expectedUpdatedAt = new Date(input.expectedUpdatedAt);
    if (!Number.isFinite(expectedUpdatedAt.getTime()) || expectedUpdatedAt.toISOString() !== input.expectedUpdatedAt) {
      throw new ConflictException("The expectedUpdatedAt timestamp is invalid.");
    }
    if (input.reason !== undefined && typeof input.reason !== "string") {
      throw new ConflictException("The lifecycle reason must be text.");
    }

    const now = new Date();
    const stepUp = evaluatePlatformAdminStepUp({
      principal: input.principal,
      requiredAcr: process.env.OIDC_PLATFORM_ADMIN_ACR,
      maxAgeSeconds: Number(process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS ?? 300),
      now
    });
    try {
      const result = await this.mongo.withTransaction(async (session) => {
        const allowed = stepUp.allowed &&
          await this.audit.hasGrant(actorId, "platform.tenant.manage", now, session);
        if (!allowed) {
          const denied = this.auditPayload({ actorId, slug: input.slug as string, now, requestId: input.requestId, outcome: "DENIED" });
          await this.audit.appendAudit(denied, session);
          return { authorized: false as const };
        }

        const tenant = await this.tenants.findBySlug(input.slug as string, session);
        if (!tenant) throw new NotFoundException("Tenant was not found.");
        if (!(tenant.updatedAt instanceof Date) || tenant.updatedAt.getTime() !== expectedUpdatedAt.getTime()) {
          throw new ConflictException("Tenant lifecycle state changed; refresh the tenant record and retry.");
        }
        const transition = resolveTenantLifecycleTransition({
          currentStatus: tenant.status as TenantLifecycleStatus,
          action: input.action as TenantLifecycleAction,
          ...(input.reason === undefined ? {} : { reason: input.reason as string })
        });
        const updated = await this.tenants.compareAndSetLifecycle({
          id: tenant._id, slug: tenant.slug, previousStatus: tenant.status,
          expectedUpdatedAt, status: transition.status, updatedAt: now, session
        });
        if (updated.matchedCount !== 1 || updated.modifiedCount !== 1) {
          throw new ConflictException("Tenant lifecycle state changed; refresh the tenant record and retry.");
        }
        await this.audit.appendAudit(this.auditPayload({
          actorId, slug: input.slug as string, now, requestId: input.requestId, outcome: "SUCCESS",
          operation: `platform.tenant.lifecycle.${transition.action}`,
          reasonCode: transition.reason
        }), session);
        return {
          authorized: true as const,
          tenantSlug: tenant.slug as string,
          previousStatus: transition.previousStatus,
          status: transition.status,
          updatedAt: now.toISOString()
        };
      });
      if (!result.authorized) throw new ForbiddenException("Tenant lifecycle management is not authorized.");
      return result;
    } catch (error) {
      if (error instanceof ForbiddenException || error instanceof NotFoundException || error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException("Tenant lifecycle update or its audit evidence is unavailable.");
    }
  }

  private auditPayload(input: {
    actorId: string; slug: string; now: Date; requestId?: string; outcome: "SUCCESS" | "DENIED";
    operation?: string; reasonCode?: string;
  }) {
    const requestId = typeof input.requestId === "string" && input.requestId.length > 0 &&
      input.requestId.length <= 128 && input.requestId === input.requestId.trim() ? input.requestId : undefined;
    const payload = {
      _id: randomUUID(), schemaVersion: 1, eventId: randomUUID(), occurredAt: input.now,
      actorType: "platform-admin", action: "platform.admin_action", outcome: input.outcome,
      actorId: input.actorId, resourceType: "tenant_registry", resourceId: input.slug,
      correlationId: requestId ?? randomUUID(), ...(requestId ? { requestId } : {}),
      operation: input.operation ?? "platform.tenant.lifecycle.denied",
      targetType: "tenant", targetId: input.slug,
      ...(input.reasonCode ? { reasonCode: input.reasonCode } : {})
    };
    const canonical = JSON.stringify({ ...payload, occurredAt: input.now.toISOString() });
    return { ...payload, integrityHash: createHash("sha256").update(canonical, "utf8").digest("hex") };
  }
}
