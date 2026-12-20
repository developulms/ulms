import { BadRequestException, ConflictException, ForbiddenException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import { MongoService } from "../database/mongo.service";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { evaluatePlatformAdminStepUp } from "./platform-admin-step-up";
import { PlatformAuditReadRepository } from "./platform-audit-read.repository";

export type TenantLifecycleStatus = "provisioning" | "active" | "suspended" | "archived";
const TENANT_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;


export function normalizeTenantProvisioningInput(input: { slug: unknown; name: unknown; reason: unknown }): {
  slug: string; name: string; reason: string;
} {
  if (typeof input.slug !== "string" || input.slug.length < 2 ||
      input.slug.length > 80 || !TENANT_SLUG.test(input.slug)) {
    throw new BadRequestException("A valid lowercase tenant slug is required.");
  }
  if (typeof input.name !== "string" || input.name.trim().length < 2 ||
      input.name.trim().length > 200 || input.name !== input.name.trim()) {
    throw new BadRequestException("A trimmed tenant name between 2 and 200 characters is required.");
  }
  if (typeof input.reason !== "string" || input.reason.trim().length < 8 ||
      input.reason.trim().length > 500 || input.reason !== input.reason.trim()) {
    throw new BadRequestException("A trimmed provisioning reason between 8 and 500 characters is required.");
  }
  return { slug: input.slug, name: input.name, reason: input.reason };
}

export function tenantLifecycleTransition(current: TenantLifecycleStatus, target: TenantLifecycleStatus): boolean {
  const transitions: Readonly<Record<TenantLifecycleStatus, readonly TenantLifecycleStatus[]>> = {
    provisioning: ["active"],
    active: ["suspended"],
    suspended: ["active", "archived"],
    archived: []
  };
  return transitions[current].includes(target);
}

function parseExpectedUpdatedAt(value: unknown): Date {
  if (typeof value !== "string" || value.length > 40) {
    throw new BadRequestException("expectedUpdatedAt must be a canonical ISO timestamp.");
  }
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString() !== value) {
    throw new BadRequestException("expectedUpdatedAt must be a canonical ISO timestamp.");
  }
  return parsed;
}

@Injectable()
export class PlatformTenantLifecycleService {
  constructor(
    private readonly mongo: MongoService,
    private readonly audit: PlatformAuditReadRepository
  ) {}


  async provision(input: {
    principal: UlmsAuthenticatedPrincipal | undefined;
    requestId?: string;
    slug: unknown;
    name: unknown;
    reason: unknown;
  }): Promise<{ tenantId: string; name: string; status: "provisioning"; createdAt: string }> {
    const actorId = input.principal?.subjectId;
    if (typeof actorId !== "string" || !actorId.trim() || actorId.length > 256) {
      throw new ForbiddenException("A verified platform administrator identity is required.");
    }
    const normalized = normalizeTenantProvisioningInput(input);
    const now = new Date();
    const stepUp = evaluatePlatformAdminStepUp({
      principal: input.principal,
      requiredAcr: process.env.OIDC_PLATFORM_ADMIN_ACR,
      maxAgeSeconds: Number(process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS ?? 300),
      now
    });
    try {
      const outcome = await this.mongo.withTransaction(async (session) => {
        const allowed = stepUp.allowed &&
          await this.audit.hasGrant(actorId, "tenant.lifecycle.manage", now, session);
        if (!allowed) {
          const denied = {
            _id: randomUUID(), schemaVersion: 1 as const, eventId: randomUUID(), occurredAt: now,
            actorType: "platform-admin", action: "platform.admin_action", outcome: "DENIED",
            actorId, resourceType: "tenant", resourceId: normalized.slug,
            correlationId: input.requestId ?? randomUUID(), operation: "tenant.provision",
            targetType: "tenant", targetId: normalized.slug, reasonCode: "PLATFORM_GRANT_OR_STEP_UP_REQUIRED"
          };
          const canonical = JSON.stringify({ ...denied, occurredAt: now.toISOString() });
          const integrityHash = createHash("sha256").update(canonical, "utf8").digest("hex");
          await this.audit.appendAudit({ ...denied, integrityHash }, session);
          return { authorized: false as const };
        }

        await this.mongo.db.collection("tenant_registry").insertOne({
          slug: normalized.slug,
          name: normalized.name,
          status: "provisioning",
          createdAt: now,
          updatedAt: now
        }, { session });

        const event = {
          _id: randomUUID(), schemaVersion: 1 as const, eventId: randomUUID(), occurredAt: now,
          actorType: "platform-admin", action: "platform.admin_action", outcome: "SUCCESS",
          actorId, resourceType: "tenant", resourceId: normalized.slug,
          correlationId: input.requestId ?? randomUUID(), operation: "tenant.provision",
          targetType: "tenant", targetId: normalized.slug,
          reasonCode: "TENANT_PROVISIONED", reason: normalized.reason
        };
        const canonical = JSON.stringify({ ...event, occurredAt: now.toISOString() });
        const integrityHash = createHash("sha256").update(canonical, "utf8").digest("hex");
        await this.audit.appendAudit({ ...event, integrityHash }, session);
        return { authorized: true as const };
      });
      if (!outcome.authorized) throw new ForbiddenException("Tenant provisioning is not authorized.");
    } catch (error) {
      if (error instanceof BadRequestException || error instanceof ConflictException ||
          error instanceof ForbiddenException) throw error;
      if (error && typeof error === "object" && "code" in error && error.code === 11000) {
        throw new ConflictException("A tenant with this slug already exists.");
      }
      throw new ServiceUnavailableException("Tenant provisioning or audit evidence is unavailable.");
    }
    return {
      tenantId: normalized.slug,
      name: normalized.name,
      status: "provisioning",
      createdAt: now.toISOString()
    };
  }

  async transition(input: {
    principal: UlmsAuthenticatedPrincipal | undefined;
    requestId?: string;
    tenantId: unknown;
    targetStatus: unknown;
    expectedUpdatedAt: unknown;
    reason: unknown;
  }): Promise<{ tenantId: string; status: TenantLifecycleStatus; updatedAt: string }> {
    const actorId = input.principal?.subjectId;
    if (typeof actorId !== "string" || !actorId.trim() || actorId.length > 256) {
      throw new ForbiddenException("A verified platform administrator identity is required.");
    }
    if (typeof input.tenantId !== "string" || input.tenantId.length < 2 ||
        input.tenantId.length > 80 || !TENANT_SLUG.test(input.tenantId)) {
      throw new BadRequestException("A valid tenant slug is required.");
    }
    const statuses: readonly string[] = ["provisioning", "active", "suspended", "archived"];
    if (typeof input.targetStatus !== "string" || !statuses.includes(input.targetStatus)) {
      throw new BadRequestException("Unsupported tenant lifecycle status.");
    }
    const tenantId = input.tenantId;
    const targetStatus = input.targetStatus as TenantLifecycleStatus;
    const expectedUpdatedAt = parseExpectedUpdatedAt(input.expectedUpdatedAt);
    if (typeof input.reason !== "string" || input.reason.trim().length < 8 ||
        input.reason.trim().length > 500 || input.reason !== input.reason.trim()) {
      throw new BadRequestException("A trimmed lifecycle reason between 8 and 500 characters is required.");
    }

    const now = new Date();
    const stepUp = evaluatePlatformAdminStepUp({
      principal: input.principal,
      requiredAcr: process.env.OIDC_PLATFORM_ADMIN_ACR,
      maxAgeSeconds: Number(process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS ?? 300),
      now
    });
    let outcome: { authorized: boolean; status?: TenantLifecycleStatus; updatedAt?: Date; conflict?: boolean };
    try {
      outcome = await this.mongo.withTransaction(async (session) => {
        const allowed = stepUp.allowed &&
          await this.audit.hasGrant(actorId, "tenant.lifecycle.manage", now, session);
        if (!allowed) {
          const denied = {
            _id: randomUUID(), schemaVersion: 1 as const, eventId: randomUUID(), occurredAt: now,
            actorType: "platform-admin", action: "platform.admin_action", outcome: "DENIED",
            actorId, resourceType: "tenant", resourceId: tenantId,
            correlationId: input.requestId ?? randomUUID(), operation: "tenant.lifecycle.transition",
            targetType: "tenant", targetId: tenantId, reasonCode: "PLATFORM_GRANT_OR_STEP_UP_REQUIRED"
          };
          const canonical = JSON.stringify({ ...denied, occurredAt: now.toISOString() });
          const integrityHash = createHash("sha256").update(canonical, "utf8").digest("hex");
          await this.audit.appendAudit({ ...denied, integrityHash }, session);
          return { authorized: false };
        }

        const collection = this.mongo.db.collection<{
          slug: string; name: string; status: TenantLifecycleStatus; createdAt: Date; updatedAt: Date;
        }>("tenant_registry");
        const tenant = await collection.findOne({ slug: tenantId }, { session });
        if (!tenant) throw new ConflictException("The tenant does not exist.");
        if (!(statuses as string[]).includes(tenant.status)) {
          throw new ConflictException("The tenant has an unsupported lifecycle status.");
        }
        if (tenant.updatedAt.getTime() !== expectedUpdatedAt.getTime()) {
          return { authorized: true, conflict: true };
        }
        if (!tenantLifecycleTransition(tenant.status, targetStatus)) {
          throw new ConflictException("The requested tenant lifecycle transition is not permitted.");
        }

        const update = await collection.updateOne(
          { slug: input.tenantId, status: tenant.status, updatedAt: expectedUpdatedAt },
          { $set: { status: targetStatus, updatedAt: now } },
          { session }
        );
        if (update.matchedCount !== 1) return { authorized: true, conflict: true };

        const event = {
          _id: randomUUID(), schemaVersion: 1 as const, eventId: randomUUID(), occurredAt: now,
          actorType: "platform-admin", action: "platform.admin_action", outcome: "SUCCESS",
          actorId, resourceType: "tenant", resourceId: input.tenantId,
          correlationId: input.requestId ?? randomUUID(), operation: "tenant.lifecycle.transition",
          targetType: "tenant", targetId: input.tenantId, reasonCode: "TENANT_LIFECYCLE_CHANGE", reason: input.reason
        };
        const canonical = JSON.stringify({ ...event, occurredAt: now.toISOString() });
        const integrityHash = createHash("sha256").update(canonical, "utf8").digest("hex");
        await this.audit.appendAudit({ ...event, integrityHash }, session);
        return { authorized: true, status: targetStatus, updatedAt: now };
      });
    } catch (error) {
      if (error instanceof BadRequestException || error instanceof ConflictException ||
          error instanceof ForbiddenException) throw error;
      throw new ServiceUnavailableException("Tenant lifecycle transition or audit evidence is unavailable.");
    }

    if (!outcome.authorized) throw new ForbiddenException("Tenant lifecycle management is not authorized.");
    if (outcome.conflict) throw new ConflictException("Tenant state changed; refresh the tenant and retry.");
    return {
      tenantId,
      status: outcome.status as TenantLifecycleStatus,
      updatedAt: (outcome.updatedAt as Date).toISOString()
    };
  }
}
