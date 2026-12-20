import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { TenantNotification, CreateNotificationInput, NotificationPreferences, UpdateNotificationPreferencesInput } from "./notifications.types";

interface TenantMembership {
  tenantId: string;
  subjectId: string;
  status: string;
}
type NotificationCursor = { createdAt: Date; notificationId: string };

const CATEGORIES = new Set(["academic", "finance", "service", "system"]);
const PREFERENCE_CATEGORIES = new Set(["academic", "finance", "service"]);

function boundedLimit(value: unknown): number {
  if (value === undefined) return 25;
  if (typeof value !== "string" || !/^(0|[1-9]\d{0,2})$/.test(value)) {
    throw new BadRequestException("Notification page size is invalid.");
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > 50) {
    throw new BadRequestException("Notification page size must be between 1 and 50.");
  }
  return parsed;
}

function decodeCursor(value: unknown): NotificationCursor | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.length > 512 || !/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new BadRequestException("Notification cursor is invalid.");
  }
  try {
    const bytes = Buffer.from(value, "base64url");
    if (bytes.toString("base64url") !== value) throw new Error("non-canonical cursor");
    const decoded: unknown = JSON.parse(bytes.toString("utf8"));
    if (!decoded || typeof decoded !== "object" || Array.isArray(decoded)) throw new Error("invalid cursor");
    const record = decoded as Record<string, unknown>;
    const keys = Object.keys(record).sort();
    if (keys.length !== 2 || keys[0] !== "createdAt" || keys[1] !== "notificationId" ||
        typeof record.createdAt !== "string" || typeof record.notificationId !== "string" ||
        !/^[0-9a-f-]{36}$/i.test(record.notificationId)) throw new Error("invalid cursor");
    const createdAt = new Date(record.createdAt);
    if (!Number.isFinite(createdAt.getTime()) || createdAt.toISOString() !== record.createdAt) {
      throw new Error("invalid cursor");
    }
    return { createdAt, notificationId: record.notificationId };
  } catch {
    throw new BadRequestException("Notification cursor is invalid.");
  }
}

function encodeCursor(item: TenantNotification): string {
  return Buffer.from(JSON.stringify({
    createdAt: item.createdAt.toISOString(),
    notificationId: item._id
  }), "utf8").toString("base64url");
}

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
  private get preferences() {
    return this.collections.forCollection<NotificationPreferences>("tenant_notification_preferences");
  }

  async listMine(limitInput?: unknown, cursorInput?: unknown) {
    const { subjectId } = this.context.require();
    const limit = boundedLimit(limitInput);
    const cursor = decodeCursor(cursorInput);
    const preferences = await this.preferences.findOne({ actorId: subjectId });
    const mutedCategories = preferences?.mutedCategories ?? [];
    const filter = {
      recipientSubjectId: subjectId,
      ...(mutedCategories.length ? { category: { $nin: mutedCategories } } : {}),
      ...(cursor ? {
        $or: [
          { createdAt: { $lt: cursor.createdAt } },
          { createdAt: cursor.createdAt, _id: { $lt: cursor.notificationId } }
        ]
      } : {})
    };
    const rows = await this.notifications.find(filter)
      .sort({ createdAt: -1, _id: -1 }).limit(limit + 1).toArray();
    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit);
    const unreadCount = await this.notifications.countDocuments({ recipientSubjectId: subjectId, readAt: null, ...(mutedCategories.length ? { category: { $nin: mutedCategories } } : {}) });
    return {
      items: page.map(item => ({
        notificationId: item._id,
        title: item.title,
        body: item.body,
        category: item.category,
        createdAt: item.createdAt.toISOString(),
        readAt: item.readAt?.toISOString() ?? null
      })),
      unreadCount,
      limit,
      nextCursor: hasMore && page.length > 0 ? encodeCursor(page[page.length - 1]) : null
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

  async getMyPreferences() {
    const { subjectId } = this.context.require();
    const stored = await this.preferences.findOne({ actorId: subjectId });
    return {
      mutedCategories: stored?.mutedCategories ?? [],
      availableCategories: [...PREFERENCE_CATEGORIES].sort(),
      updatedAt: stored?.updatedAt?.toISOString() ?? null
    };
  }

  async updateMyPreferences(input: UpdateNotificationPreferencesInput) {
    const { subjectId, tenantId } = this.context.require();
    if (!input || typeof input !== "object" || Array.isArray(input) ||
      Object.keys(input).length !== 1 || !Array.isArray(input.mutedCategories) ||
      input.mutedCategories.length > PREFERENCE_CATEGORIES.size ||
      input.mutedCategories.some(category => typeof category !== "string" || !PREFERENCE_CATEGORIES.has(category)) ||
      new Set(input.mutedCategories).size !== input.mutedCategories.length) {
      throw new BadRequestException("Notification preferences must contain a unique list of supported categories.");
    }
    const mutedCategories = [...input.mutedCategories].sort() as TenantNotification["category"][];
    const now = new Date();
    return this.mongo.withTransaction(async session => {
      const existing = await this.preferences.findOne({ actorId: subjectId }, session);
      if (existing) {
        await this.preferences.updateOne(
          { actorId: subjectId },
          { $set: { mutedCategories, updatedAt: now } },
          session
        );
      } else {
        await this.preferences.insertOne({
          _id: randomUUID(), tenantId, actorId: subjectId, mutedCategories, updatedAt: now
        }, session);
      }
      await this.outbox.append({
        eventType: "communications.notification.preferences.updated",
        schemaVersion: 1,
        aggregateType: "notification-preferences",
        aggregateId: subjectId,
        payload: { mutedCategories }
      }, session);
      return { mutedCategories, availableCategories: [...CATEGORIES].sort(), updatedAt: now.toISOString() };
    });
  }

  async markRead(notificationId: string) {
    const { subjectId } = this.context.require();
    if (typeof notificationId !== "string" || !/^[0-9a-f-]{36}$/i.test(notificationId)) {
      throw new BadRequestException("A valid notification identifier is required.");
    }
    return this.mongo.withTransaction(async session => {
      const now = new Date();
      const result = await this.notifications.updateOne(
        { _id: notificationId, recipientSubjectId: subjectId, readAt: null },
        { $set: { readAt: now } },
        session
      );
      if (result.modifiedCount === 1) {
        await this.outbox.append({
          eventType: "communications.notification.read",
          schemaVersion: 1,
          aggregateType: "tenant-notification",
          aggregateId: notificationId,
          payload: { recipientSubjectId: subjectId }
        }, session);
        return { notificationId, readAt: now.toISOString(), alreadyRead: false };
      }
      const existing = await this.notifications.findOne(
        { _id: notificationId, recipientSubjectId: subjectId },
        session
      );
      if (!existing) throw new NotFoundException("Notification was not found for this account.");
      return { notificationId, readAt: existing.readAt?.toISOString() ?? now.toISOString(), alreadyRead: true };
    });
  }
}
