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
function strictRecord(value: unknown, allowed: readonly string[], required: readonly string[], field: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new BadRequestException(field + " must be a plain object.");
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) throw new BadRequestException(field + " must be a plain object.");
  const keys = Reflect.ownKeys(value);
  if (keys.some(key => typeof key !== "string" || !allowed.includes(key))) throw new BadRequestException(field + " contains unsupported properties.");
  for (const key of keys as string[]) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) throw new BadRequestException(field + " must contain only enumerable data properties.");
  }
  for (const key of required) if (!Object.prototype.hasOwnProperty.call(value, key)) throw new BadRequestException(field + " is missing " + key + ".");
  return value as Record<string, unknown>;
}
function strictArray(value: unknown, field: string, min: number, max: number): unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length < min || value.length > max) {
    throw new BadRequestException(field + " must be a bounded ordinary array.");
  }
  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1 || !keys.includes("length")) throw new BadRequestException(field + " must be dense and contain no extra properties.");
  const result: unknown[] = [];
  for (let index = 0; index < value.length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) throw new BadRequestException(field + " cannot contain holes or accessor properties.");
    result.push(descriptor.value);
  }
  return result;
}
function validateAudience(value: unknown, tenantId: string, visibility: string): AnnouncementAudienceScope[] {
  const scopes = strictArray(value, "Announcement audience", 1, 100);
  const seen = new Set<string>();
  return scopes.map((entry, index): AnnouncementAudienceScope => {
    const scope = strictRecord(entry, ["kind", "tenantId", "targetId"], ["kind", "tenantId"], "Announcement audience scope " + index);
    if (typeof scope.kind !== "string" || !KINDS.has(scope.kind) || scope.tenantId !== tenantId) {
      throw new BadRequestException("Announcement audience scope is invalid or outside the active tenant.");
    }
    if (visibility === "PUBLIC" && scope.kind !== "TENANT") {
      throw new BadRequestException("Public announcements require tenant-wide audience scope.");
    }
    const targetId = scope.kind === "TENANT" ? tenantId : scope.targetId;
    if (scope.kind !== "TENANT" && !validId(targetId)) throw new BadRequestException("Announcement audience target is invalid.");
    if (scope.kind === "TENANT" && scope.targetId !== undefined && scope.targetId !== tenantId) {
      throw new BadRequestException("Tenant-wide audience target must match the active tenant.");
    }
    const key = scope.kind + ":" + targetId;
    if (seen.has(key)) throw new BadRequestException("Announcement audience contains duplicate scopes.");
    seen.add(key);
    return { kind: scope.kind as AnnouncementAudienceScope["kind"], tenantId, ...(scope.kind === "TENANT" ? {} : { targetId: targetId as string }) };
  });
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
    if ((limitInput !== undefined && (typeof limitInput !== "string" || !/^(0|[1-9]\d{0,2})$/.test(limitInput))) ||
        !Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
      throw new BadRequestException("Announcement page size must be between 1 and 50.");
    }
    if ((offsetInput !== undefined && (typeof offsetInput !== "string" || !/^(0|[1-9]\d{0,4})$/.test(offsetInput))) ||
        !Number.isSafeInteger(offset) || offset < 0 || offset > 10000) {
      throw new BadRequestException("Announcement page offset must be between 0 and 10000.");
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

  async create(input: CreateAnnouncementInput) {
    const { tenantId, subjectId } = this.context.require();
    const source = strictRecord(input, ["title", "body", "visibility", "audience", "publishAt"], ["title", "body", "audience"], "Announcement input");
    if (typeof source.title !== "string" || !source.title.trim() || source.title.trim().length > 180 ||
      typeof source.body !== "string" || !source.body.trim() || source.body.trim().length > 20000) {
      throw new BadRequestException("Announcement title or body is invalid.");
    }
    const visibility = source.visibility === undefined ? "INTERNAL" : source.visibility;
    if (typeof visibility !== "string" || !VISIBILITIES.has(visibility)) throw new BadRequestException("Announcement visibility is invalid.");
    const audience = validateAudience(source.audience, tenantId, visibility);
    const publishAtInput = source.publishAt;
    const publishAt = publishAtInput == null ? null : new Date(typeof publishAtInput === "string" ? publishAtInput : Number.NaN);
    if (publishAt && (!Number.isFinite(publishAt.getTime()) || typeof publishAtInput !== "string" || publishAt.toISOString() !== publishAtInput)) {
      throw new BadRequestException("Announcement publishAt must be a canonical UTC timestamp.");
    }
    const now = new Date();
    const item: TenantAnnouncement = {
      _id: randomUUID(), tenantId, title: (source.title as string).trim(), body: (source.body as string).trim(),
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
    if ((action !== "publish" && action !== "withdraw") || !/^[0-9a-f-]{36}$/i.test(id) || !Number.isSafeInteger(expectedVersion) || expectedVersion < 1) {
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
