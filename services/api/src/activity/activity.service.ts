import { BadRequestException, Injectable } from "@nestjs/common";
import { Buffer } from "node:buffer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { TenantActivityEvent } from "./activity.types";

type ActivityCursor = { occurredAt: Date; eventId: string };

function boundedLimit(value: unknown): number {
  if (value === undefined) return 25;
  if (typeof value !== "string" || !/^(0|[1-9]\d{0,2})$/.test(value)) {
    throw new BadRequestException("Activity page size is invalid.");
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > 50) {
    throw new BadRequestException("Activity page size must be between 1 and 50.");
  }
  return parsed;
}

function decodeCursor(value: unknown): ActivityCursor | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.length > 512 || !/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new BadRequestException("Activity cursor is invalid.");
  }
  try {
    const bytes = Buffer.from(value, "base64url");
    // Buffer's base64url decoder is intentionally permissive. Require the exact
    // canonical representation so malformed aliases cannot describe one cursor.
    if (bytes.toString("base64url") !== value) throw new Error("non-canonical cursor");
    const decoded: unknown = JSON.parse(bytes.toString("utf8"));
    if (!decoded || typeof decoded !== "object" || Array.isArray(decoded)) throw new Error("invalid cursor");
    const record = decoded as Record<string, unknown>;
    const keys = Object.keys(record).sort();
    if (keys.length !== 2 || keys[0] !== "eventId" || keys[1] !== "occurredAt" ||
        typeof record.occurredAt !== "string" || typeof record.eventId !== "string" ||
        record.eventId.length < 1 || record.eventId.length > 128 ||
        record.eventId.trim() !== record.eventId || /[\\u0000-\\u001f\\u007f]/.test(record.eventId)) {
      throw new Error("invalid cursor");
    }
    const occurredAt = new Date(record.occurredAt);
    if (!Number.isFinite(occurredAt.getTime()) || occurredAt.toISOString() !== record.occurredAt) {
      throw new Error("invalid cursor");
    }
    return { occurredAt, eventId: record.eventId };
  } catch {
    throw new BadRequestException("Activity cursor is invalid.");
  }
}

function encodeCursor(item: TenantActivityEvent): string {
  return Buffer.from(JSON.stringify({
    occurredAt: item.occurredAt.toISOString(),
    eventId: item._id
  }), "utf8").toString("base64url");
}

@Injectable()
export class ActivityService {
  constructor(
    private readonly tenantContext: TenantContextService,
    private readonly collections: TenantMongoCollectionFactory
  ) {}

  async listMine(limitInput?: unknown, cursorInput?: unknown) {
    const context = this.tenantContext.require();
    const limit = boundedLimit(limitInput);
    const cursor = decodeCursor(cursorInput);
    const filter = {
      subjectId: context.subjectId,
      ...(cursor ? {
        $or: [
          { occurredAt: { $lt: cursor.occurredAt } },
          { occurredAt: cursor.occurredAt, _id: { $lt: cursor.eventId } }
        ]
      } : {})
    };
    const rows = await this.collections.forCollection<TenantActivityEvent>("tenant_activity_events")
      .find(filter)
      .sort({ occurredAt: -1, _id: -1 })
      .limit(limit + 1)
      .toArray();
    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit);
    return {
      items: page.map(item => ({
        eventId: item._id,
        eventType: item.eventType,
        aggregateType: item.aggregateType,
        aggregateId: item.aggregateId,
        occurredAt: item.occurredAt.toISOString()
      })),
      limit,
      nextCursor: hasMore && page.length > 0 ? encodeCursor(page[page.length - 1]) : null
    };
  }
}
