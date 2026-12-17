import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { AuthorizationService } from "../authorization/authorization.service";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { AgentConversation, AgentMemory, AgentMemoryCategory, AgentMemoryView } from "./agent.types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CONTACT_VALUE = /(?:[^@\s]+@[^@\s]+\.[^@\s]+)|(?:\+?\d[\d ().-]{8,}\d)/;
const CREDENTIAL_TEXT = /\b(?:password|api.?key|access.?token|private.?key|client.?secret|passport number|national.?id(?: number)?|bank account(?: number)?|phone number|email address|home address|date of birth)\b/i;
const MAX_ACTIVE_MEMORIES = 25;
const MAX_TITLE_LENGTH = 80;
const MAX_CONTENT_LENGTH = 1200;
const MEMORY_TTL_MS = 90 * 24 * 60 * 60 * 1000;

function memoryView(value: AgentMemory): AgentMemoryView {
  return {
    id: value._id,
    title: value.title,
    content: value.content,
    category: value.category,
    ...(value.sourceConversationId ? { sourceConversationId: value.sourceConversationId } : {}),
    createdAt: value.createdAt.toISOString(),
    updatedAt: value.updatedAt.toISOString(),
    expiresAt: value.expiresAt.toISOString()
  };
}

function safeText(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== "string") throw new BadRequestException("Memory " + field + " must be text.");
  const normalized = value.trim();
  if (!normalized || normalized.length > maxLength ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(normalized) ||
      CONTACT_VALUE.test(normalized) || CREDENTIAL_TEXT.test(normalized)) {
    throw new BadRequestException("Memory " + field + " is empty, too long, or contains disallowed sensitive data.");
  }
  return normalized;
}

@Injectable()
export class AgentMemoryService {
  constructor(
    private readonly tenantContext: TenantContextService,
    private readonly collections: TenantMongoCollectionFactory,
    private readonly mongo: MongoService,
    private readonly outbox: OutboxWriter,
    private readonly authorization: AuthorizationService
  ) {}

  private get memories() {
    return this.collections.forCollection<AgentMemory>("agent_memories");
  }

  private get conversations() {
    return this.collections.forCollection<AgentConversation>("agent_conversations");
  }

  private authorizeMemoryManagement() {
    const context = this.tenantContext.require();
    this.authorization.assertCurrentAllowed(
      { type: "agent-memory", tenantId: context.tenantId },
      "agent.memory.manage",
      { requiredPermissions: ["agent.memory.manage"] }
    );
    return context;
  }

  async list(): Promise<AgentMemoryView[]> {
    const context = this.authorizeMemoryManagement();
    const now = new Date();
    const rows = await this.memories.find({
      ownerId: context.subjectId,
      status: "active",
      expiresAt: { $gt: now }
    }).sort({ updatedAt: -1, _id: -1 }).limit(MAX_ACTIVE_MEMORIES).toArray();
    return rows.map(memoryView);
  }

  async create(input: {
    title: unknown;
    content: unknown;
    category: unknown;
    sourceConversationId?: unknown;
  }): Promise<AgentMemoryView> {
    const context = this.authorizeMemoryManagement();
    const title = safeText(input.title, "title", MAX_TITLE_LENGTH);
    const content = safeText(input.content, "content", MAX_CONTENT_LENGTH);
    if (input.category !== "preference" && input.category !== "project_context") {
      throw new BadRequestException("Memory category must be preference or project_context.");
    }
    let sourceConversationId: string | undefined;
    if (input.sourceConversationId !== undefined) {
      if (typeof input.sourceConversationId !== "string" || !UUID.test(input.sourceConversationId)) {
        throw new BadRequestException("The source conversation identifier is invalid.");
      }
      const conversation = await this.conversations.findOne({
        _id: input.sourceConversationId,
        ownerId: context.subjectId,
        status: "active"
      });
      if (!conversation) throw new NotFoundException("The source conversation is unavailable.");
      sourceConversationId = input.sourceConversationId;
    }

    const now = new Date();
    const memory: AgentMemory = {
      _id: randomUUID(),
      tenantId: context.tenantId,
      ownerId: context.subjectId,
      title,
      content,
      category: input.category as AgentMemoryCategory,
      ...(sourceConversationId ? { sourceConversationId } : {}),
      status: "active",
      createdAt: now,
      updatedAt: now,
      expiresAt: new Date(now.getTime() + MEMORY_TTL_MS)
    };

    await this.mongo.withTransaction(async session => {
      const count = await this.memories.countDocuments({
        ownerId: context.subjectId,
        status: "active",
        expiresAt: { $gt: now }
      }, session);
      if (count >= MAX_ACTIVE_MEMORIES) {
        throw new ConflictException("The saved-memory limit has been reached. Delete an older memory first.");
      }
      await this.memories.insertOne(memory, session);
      await this.outbox.append({
        eventType: "agent.memory.created",
        schemaVersion: 1,
        aggregateType: "agent_memory",
        aggregateId: memory._id,
        payload: {
          memoryId: memory._id,
          ownerId: context.subjectId,
          category: memory.category,
          expiresAt: memory.expiresAt.toISOString()
        }
      }, session);
    });
    return memoryView(memory);
  }

  async delete(memoryId: string): Promise<{ id: string; deleted: true }> {
    const context = this.authorizeMemoryManagement();
    if (typeof memoryId !== "string" || !UUID.test(memoryId)) {
      throw new BadRequestException("The memory identifier is invalid.");
    }
    await this.mongo.withTransaction(async session => {
      const existing = await this.memories.findOne({
        _id: memoryId,
        ownerId: context.subjectId,
        status: "active"
      }, session);
      if (!existing) throw new NotFoundException("The saved memory is unavailable.");
      const result = await this.memories.deleteOne({
        _id: memoryId,
        ownerId: context.subjectId,
        status: "active"
      }, session);
      if (result.deletedCount !== 1) throw new ConflictException("The memory changed while it was being deleted.");
      await this.outbox.append({
        eventType: "agent.memory.deleted",
        schemaVersion: 1,
        aggregateType: "agent_memory",
        aggregateId: memoryId,
        payload: { memoryId, ownerId: context.subjectId, category: existing.category }
      }, session);
    });
    return { id: memoryId, deleted: true };
  }
}
