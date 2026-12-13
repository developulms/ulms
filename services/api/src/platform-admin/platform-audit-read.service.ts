import { ForbiddenException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import { MongoService } from "../database/mongo.service";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { evaluatePlatformAdminStepUp } from "./platform-admin-step-up";
import { PlatformAuditReadRepository, PlatformAuditReadRecord } from "./platform-audit-read.repository";

const MAX_PAGE_SIZE = 100;
const MAX_EXPORT_SIZE = 500;
const MAX_OFFSET = 10_000;
const MAX_RANGE_MS = 90 * 24 * 60 * 60 * 1000;

function boundedInteger(value: unknown, fallback: number, maximum: number): number {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^(0|[1-9]\d{0,5})$/.test(value)) {
    throw new ForbiddenException("Invalid audit pagination.");
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed > maximum) throw new ForbiddenException("Audit pagination exceeds the allowed range.");
  return parsed;
}

function dateRange(from: unknown, to: unknown, now: Date): { from: Date; to: Date } {
  const end = to === undefined || to === "" ? now : new Date(String(to));
  const start = from === undefined || from === "" ? new Date(end.getTime() - 24 * 60 * 60 * 1000) : new Date(String(from));
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) ||
      start.toISOString() !== (from === undefined || from === "" ? start.toISOString() : String(from)) ||
      end.toISOString() !== (to === undefined || to === "" ? end.toISOString() : String(to)) ||
      start >= end || end > now || end.getTime() - start.getTime() > MAX_RANGE_MS) {
    throw new ForbiddenException("Audit date range must be valid ISO timestamps within the last 90 days.");
  }
  return { from: start, to: end };
}

@Injectable()
export class PlatformAuditReadService {
  constructor(private readonly mongo: MongoService, private readonly repository: PlatformAuditReadRepository) {}

  async list(input: {
    principal: UlmsAuthenticatedPrincipal | undefined; requestId?: string;
    from?: unknown; to?: unknown; limit?: unknown; offset?: unknown;
  }): Promise<{ items: PlatformAuditReadRecord[]; from: string; to: string; limit: number; offset: number }> {
    return this.read(input, "audit.read", false);
  }

  async export(input: {
    principal: UlmsAuthenticatedPrincipal | undefined; requestId?: string;
    from?: unknown; to?: unknown; limit?: unknown; offset?: unknown;
  }): Promise<{ items: PlatformAuditReadRecord[]; from: string; to: string; limit: number; offset: number }> {
    return this.read(input, "audit.export", true);
  }

  private async read(input: {
    principal: UlmsAuthenticatedPrincipal | undefined; requestId?: string;
    from?: unknown; to?: unknown; limit?: unknown; offset?: unknown;
  }, permission: "audit.read" | "audit.export", isExport: boolean) {
    const actorId = input.principal?.subjectId;
    if (typeof actorId !== "string" || !actorId.trim() || actorId.length > 256) {
      throw new ForbiddenException("A verified platform administrator identity is required.");
    }
    const now = new Date();
    const range = dateRange(input.from, input.to, now);
    const limit = boundedInteger(input.limit, isExport ? 250 : 50, isExport ? MAX_EXPORT_SIZE : MAX_PAGE_SIZE);
    const offset = boundedInteger(input.offset, 0, MAX_OFFSET);
    if (limit < 1) throw new ForbiddenException("Audit page size must be at least one.");
    const stepUp = evaluatePlatformAdminStepUp({
      principal: input.principal, requiredAcr: process.env.OIDC_PLATFORM_ADMIN_ACR,
      maxAgeSeconds: Number(process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS ?? 300), now
    });
    let result: { authorized: boolean; items: PlatformAuditReadRecord[] };
    try {
      result = await this.mongo.withTransaction(async (session) => {
        const authorized = stepUp.allowed && await this.repository.hasGrant(actorId, permission, now, session);
        const items = authorized ? await this.repository.list({ ...range, offset, limit }, session) : [];
        const requestId = typeof input.requestId === "string" && input.requestId.length > 0 &&
          input.requestId.length <= 128 && input.requestId === input.requestId.trim() ? input.requestId : undefined;
        const payload = {
          _id: randomUUID(), schemaVersion: 1, eventId: randomUUID(), occurredAt: now,
          actorType: "platform-admin", actorId, action: "platform.admin_action",
          outcome: authorized ? "SUCCESS" : "DENIED", resourceType: "platform_audit_events",
          resourceId: "platform-audit-events", correlationId: requestId ?? randomUUID(),
          operation: permission, targetType: "platform", targetId: "platform-audit-events",
          ...(requestId ? { requestId } : {})
        };
        const canonical = JSON.stringify({ ...payload, occurredAt: now.toISOString() });
        const integrityHash = createHash("sha256").update(canonical, "utf8").digest("hex");
        await this.repository.appendAudit({ ...payload, integrityHash }, session);
        return { authorized, items };
      });
    } catch {
      throw new ServiceUnavailableException("Platform audit records or audit evidence are unavailable.");
    }
    if (!result.authorized) throw new ForbiddenException("Platform audit access is not authorized.");
    return { items: result.items, from: range.from.toISOString(), to: range.to.toISOString(), limit, offset };
  }
}
