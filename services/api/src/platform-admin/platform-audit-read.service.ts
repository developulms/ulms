import { ForbiddenException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { MongoService } from "../database/mongo.service";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { evaluatePlatformAdminStepUp } from "./platform-admin-step-up";
import { PlatformAuditReadRepository, PlatformAuditReadRecord } from "./platform-audit-read.repository";

const MAX_PAGE_SIZE = 50;
const MAX_EXPORT_SIZE = 500;
const MAX_RANGE_MS = 90 * 24 * 60 * 60 * 1000;

interface AuditCursor { readonly occurredAt: Date; readonly id: string; }

function parseCursor(value: unknown): AuditCursor | undefined {
  if (value === undefined || value === "") return undefined;
  if (typeof value !== "string" || value.length > 512 || !/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new ForbiddenException("Invalid audit cursor.");
  }
  try {
    const decoded = Buffer.from(value, "base64url").toString("utf8");
    const parsed = JSON.parse(decoded) as { t?: unknown; id?: unknown };
    if (Buffer.from(decoded, "utf8").toString("base64url") !== value ||
        !parsed || typeof parsed.t !== "string" || typeof parsed.id !== "string" ||
        parsed.id.length < 1 || parsed.id.length > 128 ||
        !Number.isFinite(Date.parse(parsed.t)) || new Date(parsed.t).toISOString() !== parsed.t) {
      throw new Error("invalid cursor");
    }
    return { occurredAt: new Date(parsed.t), id: parsed.id };
  } catch {
    throw new ForbiddenException("Invalid audit cursor.");
  }
}

function encodeCursor(record: PlatformAuditReadRecord): string {
  return Buffer.from(JSON.stringify({
    t: record.occurredAt.toISOString(),
    id: record._id
  }), "utf8").toString("base64url");
}

function boundedLimit(value: unknown, fallback: number, maximum: number): number {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^(0|[1-9]\d{0,2})$/.test(value)) {
    throw new ForbiddenException("Invalid audit page size.");
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) {
    throw new ForbiddenException("Audit page size exceeds the allowed range.");
  }
  return parsed;
}

function dateRange(from: unknown, to: unknown, now: Date): { from: Date; to: Date } {
  const end = to === undefined || to === "" ? now : new Date(String(to));
  const start = from === undefined || from === "" ? new Date(end.getTime() - 24 * 60 * 60 * 1000) : new Date(String(from));
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) ||
      (from !== undefined && from !== "" && start.toISOString() !== String(from)) ||
      (to !== undefined && to !== "" && end.toISOString() !== String(to)) ||
      start >= end || end > now || end.getTime() - start.getTime() > MAX_RANGE_MS) {
    throw new ForbiddenException("Audit date range must be valid ISO timestamps within the last 90 days.");
  }
  return { from: start, to: end };
}

function integrityVerified(record: PlatformAuditReadRecord): boolean {
  try {
    if (record.schemaVersion !== 1 || typeof record.eventId !== "string" ||
        typeof record.integrityHash !== "string" || !/^[a-f0-9]{64}$/.test(record.integrityHash)) return false;
    const canonical = JSON.stringify({
      _id: record._id,
      schemaVersion: record.schemaVersion,
      eventId: record.eventId,
      occurredAt: record.occurredAt.toISOString(),
      actorType: record.actorType,
      action: record.action,
      outcome: record.outcome,
      actorId: record.actorId,
      resourceType: record.resourceType,
      resourceId: record.resourceId,
      correlationId: record.correlationId,
      ...(record.requestId ? { requestId: record.requestId } : {}),
      operation: record.operation,
      targetType: record.targetType,
      targetId: record.targetId
    });
    const expected = createHash("sha256").update(canonical, "utf8").digest();
    const actual = Buffer.from(record.integrityHash, "hex");
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

function publicEvent(record: PlatformAuditReadRecord) {
  const eventId = typeof record.eventId === "string" && record.eventId.length > 0
    ? record.eventId
    : createHash("sha256").update(record._id, "utf8").digest("hex");
  return {
    eventId,
    occurredAt: record.occurredAt.toISOString(),
    action: record.action,
    outcome: record.outcome,
    ...(record.actorId.length <= 128 ? { actorId: record.actorId } : {}),
    ...(record.operation ? { operation: record.operation } : {}),
    ...(record.targetType ? { targetType: record.targetType } : {}),
    ...(record.targetId ? { targetId: record.targetId } : {}),
    ...(record.reasonCode ? { reasonCode: record.reasonCode } : {}),
    ...(record.requestId ? { requestId: record.requestId } : {}),
    integrityVerified: integrityVerified(record)
  };
}

@Injectable()
export class PlatformAuditReadService {
  constructor(private readonly mongo: MongoService, private readonly repository: PlatformAuditReadRepository) {}

  async list(input: {
    principal: UlmsAuthenticatedPrincipal | undefined; requestId?: string;
    from?: unknown; to?: unknown; limit?: unknown; afterEventId?: unknown;
  }) {
    return this.read(input, "audit.read", false);
  }

  async export(input: {
    principal: UlmsAuthenticatedPrincipal | undefined; requestId?: string;
    from?: unknown; to?: unknown; limit?: unknown; afterEventId?: unknown;
  }) {
    return this.read(input, "audit.export", true);
  }

  private async read(input: {
    principal: UlmsAuthenticatedPrincipal | undefined; requestId?: string;
    from?: unknown; to?: unknown; limit?: unknown; afterEventId?: unknown;
  }, permission: "audit.read" | "audit.export", isExport: boolean) {
    const actorId = input.principal?.subjectId;
    if (typeof actorId !== "string" || !actorId.trim() || actorId.length > 256) {
      throw new ForbiddenException("A verified platform administrator identity is required.");
    }
    const now = new Date();
    const range = dateRange(input.from, input.to, now);
    const limit = boundedLimit(input.limit, isExport ? 250 : 50, isExport ? MAX_EXPORT_SIZE : MAX_PAGE_SIZE);
    const cursor = parseCursor(input.afterEventId);
    const stepUp = evaluatePlatformAdminStepUp({
      principal: input.principal, requiredAcr: process.env.OIDC_PLATFORM_ADMIN_ACR,
      maxAgeSeconds: Number(process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS ?? 300), now
    });
    let result: { authorized: boolean; items: PlatformAuditReadRecord[] };
    try {
      result = await this.mongo.withTransaction(async (session) => {
        const authorized = stepUp.allowed && await this.repository.hasGrant(actorId, permission, now, session);
        const items = authorized ? await this.repository.list({ ...range, cursor, limit }, session) : [];
        const requestId = typeof input.requestId === "string" && input.requestId.length > 0 &&
          input.requestId.length <= 128 && input.requestId === input.requestId.trim() ? input.requestId : undefined;
        const payload = {
          _id: randomUUID(), schemaVersion: 1 as const, eventId: randomUUID(), occurredAt: now,
          actorType: "platform-admin", action: "platform.admin_action",
          outcome: authorized ? "SUCCESS" : "DENIED", actorId,
          resourceType: "platform_audit_events", resourceId: "platform-audit-events",
          correlationId: requestId ?? randomUUID(),
          ...(requestId ? { requestId } : {}),
          operation: permission, targetType: "platform", targetId: "platform-audit-events"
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
        await this.repository.appendAudit({ ...payload, integrityHash }, session);
        return { authorized, items };
      });
    } catch {
      throw new ServiceUnavailableException("Platform audit records or audit evidence are unavailable.");
    }
    if (!result.authorized) throw new ForbiddenException("Platform audit access is not authorized.");
    const hasMore = result.items.length > limit;
    const page = hasMore ? result.items.slice(0, limit) : result.items;
    const items = page.map(publicEvent);
    const nextCursor = hasMore && page.length > 0 ? encodeCursor(page[page.length - 1]) : null;
    return { items, nextCursor, from: range.from.toISOString(), to: range.to.toISOString(), limit };
  }
}
