import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { Filter } from "mongodb";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { AnnouncementAudienceScope, AnnouncementStatus, CreateAnnouncementInput, TenantAnnouncement } from "./announcements.types";

const KINDS = new Set(["TENANT", "ROLE", "COHORT", "USER", "DEPARTMENT", "CAMPUS"]);
const VISIBILITIES = new Set(["INTERNAL", "PUBLIC"]);
function validId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(value);
}
function validateAudience(value: unknown, tenantId: string, visibility: string): AnnouncementAudienceScope[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 100) {
    throw new BadRequestException("Announcement audience must contain between 1 and 100 scopes.");
  }
  const seen = new Set<string>();
  const result = value.map((entry): AnnouncementAudienceScope => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry) || !KINDS.has(entry.kind) || entry.tenantId !== tenantId) {
      throw new BadRequestException("Announcement audience scope is invalid or outside the active tenant.");
    }
    if (visibility === "PUBLIC" && entry.kind !== "TENANT") {
      throw new BadRequestException("Public announcements require tenant-wide audience scope.");
    }
    const targetId = entry.kind === "TENANT" ? tenantId : entry.targetId;
    if (entry.kind !== "TENANT" && !validId(targetId)) {
      throw new BadRequestException("Announcement audience target is invalid.");
    }
    if (entry.kind === "TENANT" && entry.targetId !== undefined && entry.targetId !== tenantId) {
      throw new BadRequestException("Tenant-wide audience target must match the active tenant.");
    }
    const key = entry.kind + ":" + targetId;
    if (seen.has(key)) throw new BadRequestException("Announcement audience contains duplicate scopes.");
    seen.add(key);
    return { kind: entry.kind, tenantId, ...(entry.kind === "TENANT" ? {} : { targetId }) };
  });
  return result;
}

@Injectable()
export class AnnouncementsService {
  constructor(
    private readonly mongo: MongoService,
    private readonly context: TenantContextService,
    private readonly collections: TenantMongoCollectionFactory,
    private readonly outbox: OutboxWriter
  ) {}
  private get announcements() {
    return this.collections.forCollection<TenantAnnouncement>("tenant_announcements");
  }

  async list(statusInput?: unknown, limitInput?: unknown, offsetInput?: unknown) {
    this.context.require();
    const statuses = new Set(["DRAFT", "SCHEDULED", "PUBLISHED", "WITHDRAWN"]);
    if (statusInput !== undefined && (typeof statusInput !== "string" || !statuses.has(statusInput))) {
      throw new BadRequestException("Announcement status filter is invalid.");
    }
    const limit = limitInput === undefined ? 25 : Number(limitInput);
    const offset = offsetInput === undefined ? 0 : Number(offsetInput);
    if ((limitInput !== undefined && (typeof limitInput !== "string" || !ctype_digit(limitInput) || limitInput.length > 3)) ||
        !Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
      throw new BadRequestException("Public announcement page size must be between 1 and 50.");
    }
    if ((offsetInput !== undefined && (typeof offsetInput !== "string" || !ctype_digit(offsetInput) || offsetInput.length > 5)) ||
        !Number.isSafeInteger(offset) || offset < 0 || offset > 10000) {
      throw new BadRequestException("Public announcement page offset must be between 0 and 10000.");
    }
    const filter: Filter<TenantAnnouncement> = statusInput
      ? { status: statusInput as AnnouncementStatus }
      : {};
    const [rows, total] = await Promise.all([
      this.announcements.find(filter).sort({ createdAt: -1, _id: -1 }).skip(offset).limit(limit).toArray(),
      this.announcements.countDocuments(filter)
    ]);
    return { items: rows.map(item => this.toResponse(item)), page: { limit, offset, total, hasMore: offset + rows.length < total } };
  }

  /**
   * Read-only publication feed for trusted institutional integrations.
   * The tenant is always taken from the verified request context; callers cannot select it.
   * Only tenant-wide PUBLIC announcements in the PUBLISHED state are returned.
   */
  async listPublic(limitInput?: unknown, offsetInput?: unknown) {
    const { tenantId } = this.context.require();
    const limit = limitInput === undefined ? 25 : Number(limitInput);
    const offset = offsetInput === undefined ? 0 : Number(offsetInput);
    if ((limitInput !== undefined && (typeof limitInput !== "string" || !/^\\d{1,3}$/.test(limitInput))) ||
        !Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
      throw new BadRequestException("Public announcement page size must be between 1 and 50.");
    }
    if ((offsetInput !== undefined && (typeof offsetInput !== "string" || !/^\\d{1,5}$/.test(offsetInput))) ||
        !Number.isSafeInteger(offset) || offset < 0 || offset > 10000) {
      throw new BadRequestException("Public announcement page offset must be between 0 and 10000.");
    }
    const filter: Filter<TenantAnnouncement> = {
      visibility: "PUBLIC",
      status: "PUBLISHED",
      audience: { $elemMatch: { kind: "TENANT", tenantId } }
    };
    const [rows, total] = await Promise.all([
      this.announcements.find(filter).sort({ publishedAt: -1, _id: -1 }).skip(offset).limit(limit).toArray(),
      this.announcements.countDocuments(filter)
    ]);
    return {
      items: rows.map(item => ({
        id: item._id,
        title: item.title,
        body: item.body,
        publishedAt: item.publishedAt?.toISOString() ?? null
      })),
      page: { limit, offset, total, hasMore: offset + rows.length < total }
    };
  }

  async getPublic(id: string) {
    const { tenantId } = this.context.require();
    if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) {
      throw new BadRequestException("Announcement identifier is invalid.");
    }
    const item = await this.announcements.findOne({
      _id: id,
      visibility: "PUBLIC",
      status: "PUBLISHED",
      audience: { $elemMatch: { kind: "TENANT", tenantId } }
    } as Filter<TenantAnnouncement>);
    if (!item) throw new NotFoundException("Public announcement was not found in the active institution.");
    return {
      id: item._id,
      title: item.title,
      body: item.body,
      publishedAt: item.publishedAt?.toISOString() ?? null
    };
  }

  async create(input: CreateAnnouncementInput) {
    const { tenantId, subjectId } = this.context.require();
    if (!input || typeof input !== "object" ||
      typeof input.title !== "string" || !input.title.trim() || input.title.trim().length > 180 ||
      typeof input.body !== "string" || !input.body.trim() || input.body.trim().length > 20000) {
      throw new BadRequestException("Announcement title or body is invalid.");
    }
    const visibility = input.visibility ?? "INTERNAL";
    if (!VISIBILITIES.has(visibility)) throw new BadRequestException("Announcement visibility is invalid.");
    const audience = validateAudience(input.audience, tenantId, visibility);
    const publishAt = input.publishAt == null ? null : new Date(input.publishAt);
    if (publishAt && (!Number.isFinite(publishAt.getTime()) || typeof input.publishAt !== "string" || !/^\d{4}-\d{2}-\d{2}T/.test(input.publishAt))) {
      throw new BadRequestException("Announcement publishAt must be a valid ISO timestamp.");
    }
    const now = new Date();
    const item: TenantAnnouncement = {
      _id: randomUUID(), tenantId, title: input.title.trim(), body: input.body.trim(),
      visibility, audience, status: publishAt ? "SCHEDULED" : "DRAFT", version: 1,
      createdBy: subjectId, createdAt: now, updatedAt: now, publishAt,
      publishedAt: null, withdrawnAt: null
    };
    return this.mongo.withTransaction(async session => {
      await this.announcements.insertOne(item, session);
      await this.outbox.append({
        eventType: "communications.announcement.created", schemaVersion: 1,
        aggregateType: "tenant-announcement", aggregateId: item._id,
        payload: { status: item.status, visibility: item.visibility, version: item.version }
      }, session);
      return this.toResponse(item);
    });
  }

  async transition(id: string, action: "publish" | "withdraw", expectedVersion: number) {
    const { subjectId } = this.context.require();
    if (!/^[0-9a-f-]{36}$/i.test(id) || !Number.isSafeInteger(expectedVersion) || expectedVersion < 1) {
      throw new BadRequestException("Announcement identifier or expected version is invalid.");
    }
    return this.mongo.withTransaction(async session => {
      const current = await this.announcements.findOne({ _id: id }, session);
      if (!current) throw new NotFoundException("Announcement was not found in the active institution.");
      if (current.version !== expectedVersion) throw new ConflictException("Announcement was changed by another operator; reload before retrying.");
      const now = new Date();
      const nextStatus = action === "publish" ? "PUBLISHED" : "WITHDRAWN";
      if (action === "publish" && current.status !== "DRAFT" && current.status !== "SCHEDULED") {
        throw new ConflictException("Only draft or scheduled announcements can be published.");
      }
      if (action === "publish" && current.status === "SCHEDULED" &&
          current.publishAt !== null && current.publishAt.getTime() > now.getTime()) {
        throw new ConflictException("A scheduled announcement cannot be published before its scheduled publication time.");
      }
      if (action === "withdraw" && current.status !== "PUBLISHED") {
        throw new ConflictException("Only published announcements can be withdrawn.");
      }
      const update = await this.announcements.updateOne(
        { _id: id, version: expectedVersion, status: current.status },
        { $set: { status: nextStatus, updatedAt: now,
          ...(action === "publish" ? { publishedAt: now } : { withdrawnAt: now }) }, $inc: { version: 1 } },
        session
      );
      if (update.modifiedCount !== 1) throw new ConflictException("Announcement transition lost a concurrent update.");
      const updated = await this.announcements.findOne({ _id: id }, session);
      if (!updated) throw new NotFoundException("Announcement disappeared during transition.");
      await this.outbox.append({
        eventType: action === "publish" ? "communications.announcement.published" : "communications.announcement.withdrawn",
        schemaVersion: 1, aggregateType: "tenant-announcement", aggregateId: id,
        payload: { actorSubjectId: subjectId, version: updated.version }
      }, session);
      return this.toResponse(updated);
    });
  }

  private toResponse(item: TenantAnnouncement) {
    return { id: item._id, tenantId: item.tenantId, title: item.title, body: item.body, visibility: item.visibility,
      audience: item.audience, status: item.status, version: item.version, createdBy: item.createdBy,
      createdAt: item.createdAt.toISOString(), updatedAt: item.updatedAt.toISOString(),
      publishAt: item.publishAt?.toISOString() ?? null, publishedAt: item.publishedAt?.toISOString() ?? null,
      withdrawnAt: item.withdrawnAt?.toISOString() ?? null };
  }
}