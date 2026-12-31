import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { TenantMongoCollection } from "../tenancy/tenant-mongo-collection";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import type { Filter } from "mongodb";
import { Observable, from, switchMap } from "rxjs";
import type { MessageEvent } from "@nestjs/common";
import { AgentConversation, AgentMessage, AgentUsageRecord, conversationSummary, messageView } from "./agent.types";
import { isAgentProductProfileId, type AgentProductProfileId } from "./agent-product-profiles";

const MAX_MESSAGE_LENGTH = 16_000;
const MAX_TITLE_LENGTH = 120;
const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 100;

@Injectable()
export class AgentConversationService {
  constructor(
    private readonly tenantContext: TenantContextService,
    private readonly collections: TenantMongoCollectionFactory,
    private readonly mongo: MongoService,
    private readonly outbox: OutboxWriter
  ) {}

  private get conversations(): TenantMongoCollection<AgentConversation> {
    return this.collections.forCollection<AgentConversation>("agent_conversations");
  }

  private get messages(): TenantMongoCollection<AgentMessage> {
    return this.collections.forCollection<AgentMessage>("agent_messages");
  }

  private get usageRecords(): TenantMongoCollection<AgentUsageRecord> {
    return this.collections.forCollection<AgentUsageRecord>("agent_usage_records");
  }

  async createConversation(title?: string, productId?: AgentProductProfileId) {
    const context = this.tenantContext.require();
    if (productId !== undefined && !isAgentProductProfileId(productId)) {
      throw new BadRequestException("The selected ULMS AI product is not registered.");
    }
    const normalizedTitle = (title ?? "New conversation").trim();
    if (!normalizedTitle || normalizedTitle.length > MAX_TITLE_LENGTH) {
      throw new BadRequestException(`Conversation title must contain 1–${MAX_TITLE_LENGTH} characters.`);
    }
    const now = new Date();
    const conversation: AgentConversation = {
      _id: randomUUID(),
      tenantId: context.tenantId,
      ownerId: context.subjectId,
      title: normalizedTitle,
      ...(productId ? { productId } : {}),
      status: "active",
      messageCount: 0,
      createdAt: now,
      updatedAt: now
    };

    await this.mongo.withTransaction(async (session) => {
      await this.conversations.insertOne(conversation, session);
      await this.outbox.append({
        eventType: "agent.conversation.created",
        schemaVersion: 1,
        aggregateType: "agent_conversation",
        aggregateId: conversation._id,
        payload: { conversationId: conversation._id, ownerId: context.subjectId }
      }, session);
    });
    return conversationSummary(conversation);
  }

  async listConversations(limit = DEFAULT_PAGE_SIZE, productId?: AgentProductProfileId | "general") {
    const boundedLimit = this.pageSize(limit);
    const context = this.tenantContext.require();
    const filter: Filter<AgentConversation> = { ownerId: context.subjectId, status: "active" };
    if (productId === "general") filter.productId = { $exists: false };
    else if (productId) filter.productId = productId;
    const rows = await this.conversations.find(filter).sort({ updatedAt: -1, _id: -1 }).limit(boundedLimit).toArray();
    return rows.map(conversationSummary);
  }

  async listMyUsage(limit = DEFAULT_PAGE_SIZE) {
    const boundedLimit = this.pageSize(limit);
    const context = this.tenantContext.require();
    const rows = await this.usageRecords.find({ tenantId: context.tenantId, ownerId: context.subjectId })
      .sort({ createdAt: -1, _id: -1 }).limit(boundedLimit).toArray();
    const sum = (key: "inputTokens" | "outputTokens" | "totalTokens") =>
      rows.reduce((total, row) => total + (typeof row[key] === "number" ? row[key]! : 0), 0);
    const count = (key: "inputTokens" | "outputTokens" | "totalTokens") =>
      rows.filter(row => typeof row[key] === "number").length;
    return {
      items: rows.map(row => ({
        id: row._id,
        provider: row.provider,
        model: row.model,
        round: row.round,
        ...(row.inputTokens === undefined ? {} : { inputTokens: row.inputTokens }),
        ...(row.outputTokens === undefined ? {} : { outputTokens: row.outputTokens }),
        ...(row.totalTokens === undefined ? {} : { totalTokens: row.totalTokens }),
        createdAt: row.createdAt.toISOString()
      })),
      limit: boundedLimit,
      recordCount: rows.length,
      totals: {
        inputTokens: sum("inputTokens"), outputTokens: sum("outputTokens"), totalTokens: sum("totalTokens"),
        inputTokenRecords: count("inputTokens"), outputTokenRecords: count("outputTokens"),
        totalTokenRecords: count("totalTokens")
      }
    };
  }

  async getConversation(conversationId: string) {
    const conversation = await this.requireOwnedConversation(conversationId);
    return conversationSummary(conversation);
  }

  async listMessages(conversationId: string, limit = DEFAULT_PAGE_SIZE) {
    const boundedLimit = this.pageSize(limit);
    const context = this.tenantContext.require();
    await this.requireOwnedConversation(conversationId);
    const rows = await this.messages.find({
      conversationId,
      ownerId: context.subjectId
    }).sort({ createdAt: -1, _id: -1 }).limit(boundedLimit).toArray();
    rows.reverse();
    return rows.map(messageView);
  }

  async submitMessage(conversationId: string, content: string) {
    const context = this.tenantContext.require();
    if (typeof content !== "string") throw new BadRequestException("Message content must be text.");
    const normalizedContent = content.trim();
    if (!normalizedContent || normalizedContent.length > MAX_MESSAGE_LENGTH) {
      throw new BadRequestException(`Message content must contain 1–${MAX_MESSAGE_LENGTH} characters.`);
    }
    await this.requireOwnedConversation(conversationId);
    const now = new Date();
    const message: AgentMessage = {
      _id: randomUUID(),
      tenantId: context.tenantId,
      conversationId,
      ownerId: context.subjectId,
      role: "user",
      content: normalizedContent,
      status: "received",
      createdAt: now
    };

    await this.mongo.withTransaction(async (session) => {
      await this.messages.insertOne(message, session);
      const updated = await this.conversations.updateOne(
        { _id: conversationId, ownerId: context.subjectId, status: "active" },
        { $set: { updatedAt: now }, $inc: { messageCount: 1 } },
        session
      );
      if (updated.matchedCount !== 1) {
        throw new NotFoundException("The conversation is unavailable.");
      }
      await this.outbox.append({
        eventType: "agent.message.received",
        schemaVersion: 1,
        aggregateType: "agent_conversation",
        aggregateId: conversationId,
        payload: {
          conversationId,
          messageId: message._id,
          ownerId: context.subjectId,
          contentLength: normalizedContent.length
        }
      }, session);
    });

    return messageView(message);
  }

  streamMessages(conversationId: string, after?: string): Observable<MessageEvent> {
    const context = this.tenantContext.require();
    const cursor = this.parseMessageCursor(after);
    return from(this.requireOwnedConversation(conversationId)).pipe(
      switchMap(() => new Observable<MessageEvent>(subscriber => {
        let active = true;
        let polling = false;
        let currentCursor = cursor;
        const poll = async () => {
          if (!active || polling) return;
          polling = true;
          try {
            const filter: Filter<AgentMessage> = {
              conversationId,
              ownerId: context.subjectId
            };
            if (currentCursor) {
              filter.$or = [
                { createdAt: { $gt: currentCursor.createdAt } },
                { createdAt: currentCursor.createdAt, _id: { $gt: currentCursor.id } }
              ];
            }
            const rows = await this.tenantContext.run(context, () => this.messages.find(filter)
              .sort({ createdAt: 1, _id: 1 })
              .limit(100)
              .toArray());
            for (const row of rows) {
              if (!active) break;
              const id = row.createdAt.toISOString() + "|" + row._id;
              subscriber.next({ id, type: "message", data: messageView(row) });
              currentCursor = { createdAt: row.createdAt, id: row._id };
            }
          } catch (error) {
            subscriber.error(error);
          } finally {
            polling = false;
          }
        };
        const pollTimer = setInterval(() => { void poll(); }, 1000);
        const heartbeatTimer = setInterval(() => {
          if (active) subscriber.next({ type: "heartbeat", data: { at: new Date().toISOString() } });
        }, 15000);
        void poll();
        return () => {
          active = false;
          clearInterval(pollTimer);
          clearInterval(heartbeatTimer);
        };
      }))
    );
  }

  private parseMessageCursor(value?: string): { createdAt: Date; id: string } | undefined {
    if (value === undefined || value === "") return undefined;
    if (typeof value !== "string" || value.length > 256) {
      throw new BadRequestException("The message event cursor is invalid.");
    }
    const separator = value.indexOf("|");
    if (separator < 1 || separator === value.length - 1) {
      throw new BadRequestException("The message event cursor is invalid.");
    }
    const timestamp = value.slice(0, separator);
    const id = value.slice(separator + 1);
    const createdAt = new Date(timestamp);
    if (!Number.isFinite(createdAt.getTime()) || createdAt.toISOString() !== timestamp ||
        !/^[0-9a-f-]{36}$/i.test(id)) {
      throw new BadRequestException("The message event cursor is invalid.");
    }
    return { createdAt, id };
  }

  async cancelMessage(conversationId: string, messageId: string) {
    const context = this.tenantContext.require();
    await this.requireOwnedConversation(conversationId);
    if (typeof messageId !== "string" || !/^[0-9a-f-]{36}$/i.test(messageId)) {
      throw new BadRequestException("A valid message identifier is required.");
    }
    const filter = {
      _id: messageId,
      tenantId: context.tenantId,
      conversationId,
      ownerId: context.subjectId,
      role: "user" as const
    };
    const now = new Date();
    let updated = await this.messages.updateOne(
      { ...filter, status: "received" },
      { $set: { status: "cancelled", cancelledAt: now, errorCode: "cancelled_by_user" }, $unset: { executionCheckpoint: "" } }
    );
    if (updated.matchedCount !== 1) {
      updated = await this.messages.updateOne(
        { ...filter, status: "processing" },
        {
          $set: { status: "cancelled", cancelledAt: now, errorCode: "cancelled_by_user" },
          $unset: { leaseOwner: "", leaseUntil: "", executionId: "", executionCheckpoint: "" }
        }
      );
    }
    const message = await this.messages.findOne(filter);
    if (!message) throw new NotFoundException("The message is unavailable.");
    // Idempotent cancellation: already-completed/failed messages remain terminal
    // and are returned unchanged; only received/processing messages transition.
    return messageView(message);
  }

  private async requireOwnedConversation(conversationId: string): Promise<AgentConversation> {
    if (typeof conversationId !== "string" || !/^[0-9a-f-]{36}$/i.test(conversationId)) {
      throw new BadRequestException("A valid conversation identifier is required.");
    }
    const context = this.tenantContext.require();
    const conversation = await this.conversations.findOne({
      _id: conversationId,
      ownerId: context.subjectId
    });
    if (!conversation) throw new NotFoundException("The conversation is unavailable.");
    return conversation;
  }

  private pageSize(value: number): number {
    if (!Number.isInteger(value) || value < 1) return DEFAULT_PAGE_SIZE;
    return Math.min(value, MAX_PAGE_SIZE);
  }
}
