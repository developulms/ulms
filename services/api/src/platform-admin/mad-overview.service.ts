import { ForbiddenException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import { ClientSession } from "mongodb";

type MadOverviewMetrics = {
  activePlatformGrants: number;
  pendingPlatformApprovals: number;
  activeTenantMemberships: number;
  tenantActivity: { totalTenants: number; provisioning: number; active: number; suspended: number; archived: number; createdLast24Hours: number; recordedActivityEventsLast24Hours: number };
  demoDatasets: { total: number; enabled: number; disabled: number; hidden: number; visible: number; test: number; sandbox: number };
  platformAdminActions: { success: number; denied: number; failure: number };
};
import { MongoService } from "../database/mongo.service";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { evaluatePlatformAdminStepUp } from "./platform-admin-step-up";
import { PlatformAuditReadRepository } from "./platform-audit-read.repository";
import { MadOverviewRepository } from "./mad-overview.repository";

@Injectable()
export class MadOverviewService {
  constructor(private readonly mongo: MongoService, private readonly audit: PlatformAuditReadRepository, private readonly overview: MadOverviewRepository) {}

  async read(input: { principal: UlmsAuthenticatedPrincipal | undefined; requestId?: string }) {
    const actorId = input.principal?.subjectId;
    if (typeof actorId !== "string" || !actorId.trim() || actorId.length > 256) throw new ForbiddenException("A verified platform administrator identity is required.");
    const now = new Date();
    const stepUp = evaluatePlatformAdminStepUp({
      principal: input.principal, requiredAcr: process.env.OIDC_PLATFORM_ADMIN_ACR,
      maxAgeSeconds: Number(process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS ?? 300), now
    });
    let result: MadOverviewMetrics | null = null;
    let authorized = false;
    let aggregateFailure: ServiceUnavailableException | null = null;
    try {
      await this.mongo.withTransaction(async session => {
        authorized = stepUp.allowed && await this.audit.hasGrant(actorId, "audit.read", now, session);
        if (authorized) {
          try { result = await this.readAuthorized(now, actorId, session); }
          catch (cause) {
            aggregateFailure = cause instanceof ServiceUnavailableException
              ? cause
              : new ServiceUnavailableException("The MAD aggregate metrics could not be verified.");
          }
        }
        const requestId = typeof input.requestId === "string" && input.requestId.length > 0 &&
          input.requestId.length <= 128 && input.requestId === input.requestId.trim() ? input.requestId : undefined;
        const event = {
          _id: randomUUID(), schemaVersion: 1, eventId: randomUUID(), occurredAt: now,
          actorType: "platform-admin", action: "platform.admin_action",
          outcome: !authorized ? "DENIED" : aggregateFailure ? "FAILURE" : "SUCCESS", actorId,
          resourceType: "platform_mad_overview", resourceId: "platform-mad-overview",
          correlationId: requestId ?? randomUUID(), ...(requestId ? { requestId } : {}),
          operation: "platform.mad.overview.read", targetType: "platform", targetId: "platform-mad-overview"
        };
        const canonical = JSON.stringify({ ...event, occurredAt: now.toISOString() });
        const integrityHash = createHash("sha256").update(canonical, "utf8").digest("hex");
        await this.overview.appendAudit({ ...event, integrityHash }, session);
      });
    } catch (cause) {
      if (cause instanceof ForbiddenException || cause instanceof ServiceUnavailableException) throw cause;
      throw new ServiceUnavailableException("The MAD overview or its audit evidence is unavailable.");
    }
    if (!authorized) throw new ForbiddenException("MAD overview access requires audit.read and recent platform-admin MFA step-up.");
    if (aggregateFailure) throw aggregateFailure;
    if (!result) throw new ServiceUnavailableException("MAD aggregate metrics were not produced.");
    return { status: "ready" as const, generatedAt: now.toISOString(), ...(result as MadOverviewMetrics) };
  }

  private async readAuthorized(now: Date, actorId: string, session: ClientSession): Promise<MadOverviewMetrics> {
    const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const [
      activePlatformGrants,
      pendingPlatformApprovals,
      activeTenantMemberships,
      tenantLifecycle,
      createdLast24Hours,
      recordedActivityEventsLast24Hours,
      demoDatasets,
      platformAdminActions
    ] = await Promise.all([
      this.overview.countActivePlatformGrants(now, session),
      this.overview.countPendingApprovals(now, actorId, session),
      this.overview.countActiveTenantMemberships(session),
      this.overview.tenantLifecycleCounts(session),
      this.overview.countRecentlyCreatedTenants(since, session),
      this.overview.countRecordedTenantActivityEvents(since, session),
      this.overview.demoDatasetCounts(session),
      this.overview.platformAdminActionCounts(since, session)
    ]);
    if ([activePlatformGrants, pendingPlatformApprovals, activeTenantMemberships].some(value => !Number.isSafeInteger(value) || value < 0) ||
        Object.values(tenantLifecycle).some(value => !Number.isSafeInteger(value) || value < 0 || value > 100_000) ||
        !Number.isSafeInteger(createdLast24Hours) || createdLast24Hours < 0 || createdLast24Hours > 100_000 ||
        !Number.isSafeInteger(recordedActivityEventsLast24Hours) || recordedActivityEventsLast24Hours < 0 || recordedActivityEventsLast24Hours > 1_000_000 ||
        Object.values(demoDatasets).some(value => !Number.isSafeInteger(value) || value < 0 || value > 100_000) ||
        Object.values(platformAdminActions).some(value => !Number.isSafeInteger(value) || value < 0 || value > 100_000) ||
        activePlatformGrants > 100_000 || pendingPlatformApprovals > 100_000 || activeTenantMemberships > 1_000_000 ||
        tenantLifecycle.provisioning + tenantLifecycle.active + tenantLifecycle.suspended + tenantLifecycle.archived !== tenantLifecycle.total ||
        createdLast24Hours > tenantLifecycle.total ||
        demoDatasets.enabled + demoDatasets.disabled !== demoDatasets.total ||
        demoDatasets.hidden + demoDatasets.visible !== demoDatasets.total ||
        demoDatasets.test + demoDatasets.sandbox !== demoDatasets.total) {
      throw new ServiceUnavailableException("MAD aggregate metrics failed integrity validation.");
    }
    return {
      activePlatformGrants,
      pendingPlatformApprovals,
      activeTenantMemberships,
      tenantActivity: {
        totalTenants: tenantLifecycle.total,
        provisioning: tenantLifecycle.provisioning,
        active: tenantLifecycle.active,
        suspended: tenantLifecycle.suspended,
        archived: tenantLifecycle.archived,
        createdLast24Hours,
        recordedActivityEventsLast24Hours
      },
      demoDatasets,
      platformAdminActions
    };
  }
}
