import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { AuthorizationService } from "../authorization/authorization.service";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { CreateNoticeInput, NoticeConcurrencyInput, NoticeStatus, ScheduleNoticeInput, TenantNotice, UpdateNoticeInput } from "./notices.types";
import { TenantNoticeAudience } from "./audiences.types";
import { NoticeAudienceRecipientResolver } from "./notice-audience-recipient-resolver";
import { validateCreateNotice, validateNoticeConcurrency, validateScheduleNotice, validateUpdateNotice } from "./notices.validation";

@Injectable()
export class NoticesService {
  constructor(
    private readonly mongo: MongoService,
    private readonly context: TenantContextService,
    private readonly authorization: AuthorizationService,
    private readonly collections: TenantMongoCollectionFactory,
    private readonly outbox: OutboxWriter,
    private readonly audienceRecipients: NoticeAudienceRecipientResolver
  ) {}

  private get notices() {
    return this.collections.forCollection<TenantNotice>("tenant_notices");
  }

  private get audiences() {
    return this.collections.forCollection<TenantNoticeAudience>("tenant_notice_audiences");
  }

  private assert(action: string, notice?: TenantNotice) {
    const context = this.context.require();
    this.authorization.assertCurrentAllowed(
      { type: "tenant-notice", ...(notice ? { id: notice._id, attributes: { status: notice.status } } : {}), tenantId: context.tenantId },
      action,
      { requiredPermissions: [action] }
    );
    return context;
  }

  async create(input: CreateNoticeInput) {
    validateCreateNotice(input);
    const context = this.assert("communications.notice.create");
    return this.mongo.withTransaction(async session => {
      const now = new Date();
      const notice: TenantNotice = {
        _id: randomUUID(), tenantId: context.tenantId,
        title: input.title.trim(), body: input.body.trim(),
        status: "draft", scheduledAt: null, publishedAt: null, withdrawnAt: null,
        createdBy: context.subjectId, updatedBy: context.subjectId,
        createdAt: now, updatedAt: now
      };
      await this.notices.insertOne(notice, session);
      await this.outbox.append({
        eventType: "communications.notice.created", schemaVersion: 1,
        aggregateType: "tenant-notice", aggregateId: notice._id,
        payload: { status: notice.status }
      }, session);
      return notice;
    });
  }

  async list(status?: unknown, limitInput: unknown = 50) {
    this.assert("communications.notice.read");
    if (status !== undefined && !["draft", "scheduled", "published", "withdrawn"].includes(String(status))) {
      throw new BadRequestException("Notice status filter is invalid.");
    }
    const limit = typeof limitInput === "string" && /^(?:[1-9]|[1-9]\d|100)$/.test(limitInput)
      ? Number(limitInput)
      : limitInput === undefined ? 50 : NaN;
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new BadRequestException("Notice page size must be between 1 and 100.");
    }
    const noticeStatus = status === undefined ? undefined : status as NoticeStatus;
    return this.notices.find(noticeStatus ? { status: noticeStatus } : {}).sort({ updatedAt: -1, _id: -1 }).limit(limit).toArray();
  }

  async update(noticeId: string, input: UpdateNoticeInput) {
    validateUpdateNotice(input);
    const context = this.context.require();
    return this.mongo.withTransaction(async session => {
      const current = await this.notices.findOne({ _id: noticeId }, session);
      if (!current) throw new NotFoundException("Notice was not found.");
      this.assert("communications.notice.update", current);
      if (current.status !== "draft") throw new ConflictException("Only draft notices can be edited.");
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) throw new ConflictException("Notice changed before update; reload and retry.");
      const now = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const result = await this.notices.updateOne(
        { _id: noticeId, status: "draft", updatedAt: current.updatedAt },
        { $set: { title: input.title.trim(), body: input.body.trim(), updatedAt: now, updatedBy: context.subjectId } },
        session
      );
      if (result.modifiedCount !== 1) throw new ConflictException("Notice changed before update; reload and retry.");
      await this.outbox.append({
        eventType: "communications.notice.updated", schemaVersion: 1,
        aggregateType: "tenant-notice", aggregateId: noticeId, payload: { changedFields: ["title", "body"] }
      }, session);
      return { ...current, title: input.title.trim(), body: input.body.trim(), updatedAt: now, updatedBy: context.subjectId };
    });
  }

  async schedule(noticeId: string, input: ScheduleNoticeInput) {
    validateScheduleNotice(input);
    const context = this.context.require();
    return this.mongo.withTransaction(async session => {
      const current = await this.notices.findOne({ _id: noticeId }, session);
      if (!current) throw new NotFoundException("Notice was not found.");
      this.assert("communications.notice.schedule", current);
      if (current.status !== "draft") throw new ConflictException("Only draft notices can be scheduled.");
      const audience = await this.audiences.findOne({ noticeId }, session);
      if (!audience) throw new ConflictException("An explicit audience policy is required before scheduling a notice.");
      await this.audienceRecipients.resolve(audience, session);
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) throw new ConflictException("Notice changed before scheduling; reload and retry.");
      const scheduledAt = new Date(input.scheduledAt);
      const now = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const result = await this.notices.updateOne(
        { _id: noticeId, status: "draft", updatedAt: current.updatedAt },
        { $set: { status: "scheduled", scheduledAt, updatedAt: now, updatedBy: context.subjectId } },
        session
      );
      if (result.modifiedCount !== 1) throw new ConflictException("Notice changed before scheduling; reload and retry.");
      await this.outbox.append({
        eventType: "communications.notice.scheduled", schemaVersion: 1,
        aggregateType: "tenant-notice", aggregateId: noticeId,
        payload: { scheduledAt: scheduledAt.toISOString(), audiencePolicyId: audience._id }
      }, session);
      return { ...current, status: "scheduled" as const, scheduledAt, updatedAt: now, updatedBy: context.subjectId };
    });
  }

  async publish(noticeId: string, input: NoticeConcurrencyInput) {
    validateNoticeConcurrency(input);
    const context = this.context.require();
    return this.mongo.withTransaction(async session => {
      const current = await this.notices.findOne({ _id: noticeId }, session);
      if (!current) throw new NotFoundException("Notice was not found.");
      this.assert("communications.notice.publish", current);
      if (current.status !== "draft") throw new ConflictException("Only draft notices can be published immediately.");
      const audience = await this.audiences.findOne({ noticeId }, session);
      if (!audience) throw new ConflictException("An explicit audience policy is required before publishing a notice.");
      await this.audienceRecipients.resolve(audience, session);
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) throw new ConflictException("Notice changed before publication; reload and retry.");
      const now = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const result = await this.notices.updateOne(
        { _id: noticeId, status: "draft", updatedAt: current.updatedAt },
        { $set: { status: "published", publishedAt: now, updatedAt: now, updatedBy: context.subjectId } },
        session
      );
      if (result.modifiedCount !== 1) throw new ConflictException("Notice changed before publication; reload and retry.");
      await this.outbox.append({
        eventType: "communications.notice.published", schemaVersion: 1,
        aggregateType: "tenant-notice", aggregateId: noticeId,
        payload: { publishedAt: now.toISOString(), audiencePolicyId: audience._id }
      }, session);
      return { ...current, status: "published" as const, publishedAt: now, updatedAt: now, updatedBy: context.subjectId };
    });
  }

  async withdraw(noticeId: string, input: NoticeConcurrencyInput) {
    validateNoticeConcurrency(input);
    const context = this.context.require();
    return this.mongo.withTransaction(async session => {
      const current = await this.notices.findOne({ _id: noticeId }, session);
      if (!current) throw new NotFoundException("Notice was not found.");
      this.assert("communications.notice.withdraw", current);
      if (current.status !== "published" && current.status !== "scheduled") {
        throw new ConflictException("Only published or scheduled notices can be withdrawn.");
      }
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) throw new ConflictException("Notice changed before withdrawal; reload and retry.");
      const now = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const result = await this.notices.updateOne(
        { _id: noticeId, status: current.status, updatedAt: current.updatedAt },
        { $set: { status: "withdrawn", withdrawnAt: now, updatedAt: now, updatedBy: context.subjectId } },
        session
      );
      if (result.modifiedCount !== 1) throw new ConflictException("Notice changed before withdrawal; reload and retry.");
      await this.outbox.append({
        eventType: "communications.notice.withdrawn", schemaVersion: 1,
        aggregateType: "tenant-notice", aggregateId: noticeId, payload: { previousStatus: current.status }
      }, session);
      return { ...current, status: "withdrawn" as const, withdrawnAt: now, updatedAt: now, updatedBy: context.subjectId };
    });
  }
}
