import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { TenantNotification, CreateNotificationInput } from "./notifications.types";

interface TenantMembership {
  tenantId: string;
  subjectId: string;
  status: string;
}

const CATEGORIES = new Set(["academic", "finance", "service", "system"]);

@Injectable()
export class NotificationsService {
  constructor(
    private readonly mongo: MongoService,
    private readonly context: TenantContextService,
    private readonly collections: TenantMongoCollectionFactory,
    private readonly outbox: OutboxWriter
  ) {}

  private get notifications() {
    return this.collections.forCollection<TenantNotification>("tenant_notifications");
  }

  async listMine(limitInput?: string) {
    const { subjectId } = this.context.require();
    const limit = limitInput === undefined ? 25 : Number(limitInput);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      throw new BadRequestException("Notification page size must be between 1 and 50.");
    }
    const items = await this.notifications.find({ recipientSubjectId: subjectId })
      .sort({ createdAt: -1, _id: -1 }).limit(limit).toArray();
    const unreadCount = await this.notifications.countDocuments({ recipientSubjectId: subjectId, readAt: null });
    return {
      items: items.map(item => ({
        notificationId: item._id,
        title: item.title,
        body: item.body,
        category: item.category,
        createdAt: item.createdAt.toISOString(),
        readAt: item.readAt?.toISOString() ?? null
      })),
      unreadCount,
      limit
    };
  }

  async create(input: CreateNotificationInput) {
    const context = this.context.require();
    if (!input || typeof input !== "object" ||
      typeof input.recipientSubjectId !== "string" ||
      !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(input.recipientSubjectId) ||
      typeof input.title !== "string" || input.title.trim().length < 1 || input.title.length > 160 ||
      typeof input.body !== "string" || input.body.trim().length < 1 || input.body.length > 4000 ||
      !CATEGORIES.has(input.category)) {
      throw new BadRequestException("Notification recipient, title, body or category is invalid.");
    }
    if (input.recipientSubjectId === context.subjectId) {
      throw new BadRequestException("A notification cannot be sent to the current account.");
    }

    return this.mongo.withTransaction(async session => {
      const membership = await this.collections.forCollection<TenantMembership>("tenant_memberships")
        .findOne({ subjectId: input.recipientSubjectId, status: "active" }, session);
      if (!membership) throw new NotFoundException("An active recipient membership was not found in this institution.");
      const now = new Date();
      const item: TenantNotification = {
        _id: randomUUID(),
        tenantId: context.tenantId,
        recipientSubjectId: input.recipientSubjectId,
        senderSubjectId: context.subjectId,
        title: input.title.trim(),
        body: input.body.trim(),
        category: input.category,
        createdAt: now,
        readAt: null
      };
      await this.notifications.insertOne(item, session);
      await this.outbox.append({
        eventType: "communications.notification.created",
        schemaVersion: 1,
        aggregateType: "tenant-notification",
        aggregateId: item._id,
        payload: { recipientSubjectId: item.recipientSubjectId, category: item.category }
      }, session);
      return { notificationId: item._id, createdAt: now.toISOString(), deliveryState: "in-app-persisted" as const };
    });
  }

  async markRead(notificationId: string) {
    const { subjectId } = this.context.require();
    if (typeof notificationId !== "string" || !/^[0-9a-f-]{36}$/i.test(notificationId)) {
      throw new BadRequestException("A valid notification identifier is required.");
    }
    const now = new Date();
    const result = await this.notifications.updateOne(
      { _id: notificationId, recipientSubjectId: subjectId, readAt: null },
      { $set: { readAt: now } }
    );
    if (result.modifiedCount === 1) return { notificationId, readAt: now.toISOString(), alreadyRead: false };
    const existing = await this.notifications.findOne({ _id: notificationId, recipientSubjectId: subjectId });
    if (!existing) throw new NotFoundException("Notification was not found for this account.");
    return { notificationId, readAt: existing.readAt?.toISOString() ?? now.toISOString(), alreadyRead: true };
  }
}
