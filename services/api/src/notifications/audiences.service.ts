import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { AuthorizationService } from "../authorization/authorization.service";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { TenantNotice } from "./notices.types";
import { SetNoticeAudienceInput, TenantNoticeAudience } from "./audiences.types";
import { validateSetNoticeAudience } from "./audiences.validation";

@Injectable()
export class NoticeAudiencesService {
  constructor(
    private readonly mongo: MongoService,
    private readonly context: TenantContextService,
    private readonly authorization: AuthorizationService,
    private readonly collections: TenantMongoCollectionFactory,
    private readonly outbox: OutboxWriter
  ) {}

  private get notices() {
    return this.collections.forCollection<TenantNotice>("tenant_notices");
  }

  private get audiences() {
    return this.collections.forCollection<TenantNoticeAudience>("tenant_notice_audiences");
  }

  private assert(action: string, notice: TenantNotice) {
    const context = this.context.require();
    this.authorization.assertCurrentAllowed(
      { type: "tenant-notice-audience", id: notice._id, attributes: { noticeStatus: notice.status }, tenantId: context.tenantId },
      action,
      { requiredPermissions: [action] }
    );
    return context;
  }

  async get(noticeId: string) {
    const notice = await this.notices.findOne({ _id: noticeId });
    if (!notice) throw new NotFoundException("Notice was not found.");
    this.assert("communications.audience.read", notice);
    return this.audiences.findOne({ noticeId });
  }

  async set(noticeId: string, input: SetNoticeAudienceInput) {
    validateSetNoticeAudience(input);
    return this.mongo.withTransaction(async session => {
      const notice = await this.notices.findOne({ _id: noticeId }, session);
      if (!notice) throw new NotFoundException("Notice was not found.");
      const context = this.assert("communications.audience.manage", notice);
      if (notice.status !== "draft") {
        throw new ConflictException("Audience targeting can only be changed while a notice is a draft.");
      }

      const current = await this.audiences.findOne({ noticeId }, session);
      const now = new Date();
      if (!current) {
        if (input.expectedUpdatedAt !== null) {
          throw new ConflictException("Audience policy does not exist; reload before creating it.");
        }
        const audience: TenantNoticeAudience = {
          _id: randomUUID(),
          tenantId: context.tenantId,
          noticeId,
          matchMode: input.matchMode,
          roleCodes: [...input.roleCodes],
          cohortIds: [...input.cohortIds],
          userIds: [...input.userIds],
          createdBy: context.subjectId,
          updatedBy: context.subjectId,
          createdAt: now,
          updatedAt: now
        };
        try {
          await this.audiences.insertOne(audience, session);
        } catch (error) {
          if (error && typeof error === "object" && "code" in error && error.code === 11000) {
            throw new ConflictException("An audience policy was created concurrently; reload and replace it.");
          }
          throw error;
        }
        await this.outbox.append({
          eventType: "communications.audience.created",
          schemaVersion: 1,
          aggregateType: "tenant-notice",
          aggregateId: noticeId,
          payload: { matchMode: audience.matchMode, roleCount: audience.roleCodes.length, cohortCount: audience.cohortIds.length, userCount: audience.userIds.length }
        }, session);
        return audience;
      }

      if (!input.expectedUpdatedAt || current.updatedAt.toISOString() !== input.expectedUpdatedAt) {
        throw new ConflictException("Audience policy changed before replacement; reload and retry.");
      }
      const updatedAt = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const result = await this.audiences.updateOne(
        { _id: current._id, noticeId, updatedAt: current.updatedAt },
        { $set: {
          matchMode: input.matchMode,
          roleCodes: [...input.roleCodes],
          cohortIds: [...input.cohortIds],
          userIds: [...input.userIds],
          updatedAt,
          updatedBy: context.subjectId
        } },
        session
      );
      if (result.modifiedCount !== 1) throw new ConflictException("Audience policy changed before replacement; reload and retry.");
      await this.outbox.append({
        eventType: "communications.audience.updated",
        schemaVersion: 1,
        aggregateType: "tenant-notice",
        aggregateId: noticeId,
        payload: { matchMode: input.matchMode, roleCount: input.roleCodes.length, cohortCount: input.cohortIds.length, userCount: input.userIds.length }
      }, session);
      return {
        ...current,
        matchMode: input.matchMode,
        roleCodes: [...input.roleCodes],
        cohortIds: [...input.cohortIds],
        userIds: [...input.userIds],
        updatedAt,
        updatedBy: context.subjectId
      };
    });
  }
}
