import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { TenantMongoCollection } from "../tenancy/tenant-mongo-collection";
import {
  AgentMemoryCategory,
  AgentMemoryPreference,
  AgentMemoryRecord,
  agentMemoryView
} from "./agent-memory.types";

const MAX_MEMORY_ITEMS = 20;
const MAX_MEMORY_LENGTH = 2000;
const MEMORY_RETENTION_DAYS = 365;
const CATEGORIES: readonly AgentMemoryCategory[] = ["preference", "profile", "project", "other"];

@Injectable()
export class AgentMemoryService {
  constructor(
    private readonly tenantContext: TenantContextService,
    private readonly collections: TenantMongoCollectionFactory,
    private readonly mongo: MongoService,
    private readonly outbox: OutboxWriter
  ) {}

  private get preferences(): TenantMongoCollection<AgentMemoryPreference> {
    return this.collections.forCollection<AgentMemoryPreference>("agent_memory_preferences");
  }

  private get memories(): TenantMongoCollection<AgentMemoryRecord> {
    return this.collections.forCollection<AgentMemoryRecord>("agent_memories");
  }

  async getState() {
    const context = this.tenantContext.require();
    const preference = await this.preferences.findOne({ ownerId: context.subjectId });
    const enabled = preference?.enabled === true;
    const items = enabled
      ? await this.memories.find({
          ownerId: context.subjectId,
          expiresAt: { $gt: new Date() }
        }).sort({ createdAt: -1, _id: -1 }).limit(MAX_MEMORY_ITEMS).toArray()
      : [];
    return { enabled, items: items.map(agentMemoryView) };
  }

  async setEnabled(enabled: boolean) {
    if (typeof enabled !== "boolean") throw new BadRequestException("Memory consent must be a boolean.");
    const context = this.tenantContext.require();
    const now = new Date();
    await this.mongo.withTransaction(async session => {
      const existing = await this.preferences.findOne({ ownerId: context.subjectId }, session);
      if (existing) {
        await this.preferences.updateOne(
          { _id: existing._id, ownerId: context.subjectId },
          { $set: { enabled, updatedAt: now } },
          session
        );
      } else {
        await this.preferences.insertOne({
          _id: randomUUID(),
          tenantId: context.tenantId,
          ownerId: context.subjectId,
          enabled,
          updatedAt: now,
          memoryRevision: 0
        }, session);
      }
      // Disabling memory is a destructive privacy action: stop retrieval and
      // erase all saved entries in the same replica-set transaction.
      const deleted = !enabled
        ? await this.memories.deleteMany({ ownerId: context.subjectId }, session)
        : { deletedCount: 0 };
      await this.outbox.append({
        eventType: "agent.memory.preference.updated",
        schemaVersion: 1,
        aggregateType: "agent_memory_preference",
        aggregateId: context.subjectId,
        payload: { ownerId: context.subjectId, enabled, deletedCount: deleted.deletedCount }
      }, session);
    });
    return this.getState();
  }

  async add(content: string, category: AgentMemoryCategory = "other") {
    const context = this.tenantContext.require();
    if (typeof content !== "string") throw new BadRequestException("Memory content must be text.");
    const normalized = content.trim();
    if (!normalized || normalized.length > MAX_MEMORY_LENGTH) {
      throw new BadRequestException(`Memory content must contain 1–${MAX_MEMORY_LENGTH} characters.`);
    }
    if (!CATEGORIES.includes(category)) throw new BadRequestException("The memory category is invalid.");
    const now = new Date();
    const memory: AgentMemoryRecord = {
      _id: randomUUID(),
      tenantId: context.tenantId,
      ownerId: context.subjectId,
      content: normalized,
      category,
      createdAt: now,
      expiresAt: new Date(now.getTime() + MEMORY_RETENTION_DAYS * 24 * 60 * 60 * 1000)
    };
    await this.mongo.withTransaction(async session => {
      const preference = await this.preferences.findOne({
        ownerId: context.subjectId,
        enabled: true
      }, session);
      if (!preference) {
        throw new ForbiddenException("Enable saved memory before adding a memory entry.");
      }
      const activeCount = await this.memories.countDocuments({
        ownerId: context.subjectId,
        expiresAt: { $gt: now }
      }, session);
      if (activeCount >= MAX_MEMORY_ITEMS) {
        throw new BadRequestException(`Saved memory is limited to ${MAX_MEMORY_ITEMS} entries. Delete an entry before adding another.`);
      }
      // Touch the preference row in the same transaction to serialize concurrent
      // additions with each other and with disabling consent.
      const locked = await this.preferences.updateOne(
        { _id: preference._id, ownerId: context.subjectId, enabled: true },
        { $set: { updatedAt: now }, $inc: { memoryRevision: 1 } },
        session
      );
      if (locked.matchedCount !== 1) {
        throw new ForbiddenException("Saved memory consent changed before the entry could be stored.");
      }
      await this.memories.insertOne(memory, session);
      await this.outbox.append({
        eventType: "agent.memory.created",
        schemaVersion: 1,
        aggregateType: "agent_memory",
        aggregateId: memory._id,
        payload: {
          ownerId: context.subjectId,
          memoryId: memory._id,
          category: memory.category,
          contentLength: memory.content.length,
          expiresAt: memory.expiresAt.toISOString()
        }
      }, session);
    });
    return agentMemoryView(memory);
  }

  async remove(memoryId: string) {
    if (typeof memoryId !== "string" || !/^[0-9a-f-]{36}$/i.test(memoryId)) {
      throw new BadRequestException("A valid memory identifier is required.");
    }
    const context = this.tenantContext.require();
    await this.mongo.withTransaction(async session => {
      const result = await this.memories.deleteOne({ _id: memoryId, ownerId: context.subjectId }, session);
      if (result.deletedCount !== 1) throw new NotFoundException("The saved memory is unavailable.");
      await this.outbox.append({
        eventType: "agent.memory.deleted",
        schemaVersion: 1,
        aggregateType: "agent_memory",
        aggregateId: memoryId,
        payload: { ownerId: context.subjectId, memoryId }
      }, session);
    });
    return { deleted: true, id: memoryId };
  }

  async clear() {
    const context = this.tenantContext.require();
    let deletedCount = 0;
    await this.mongo.withTransaction(async session => {
      const result = await this.memories.deleteMany({ ownerId: context.subjectId }, session);
      deletedCount = result.deletedCount;
      if (deletedCount > 0) {
        await this.outbox.append({
          eventType: "agent.memory.cleared",
          schemaVersion: 1,
          aggregateType: "agent_memory",
          aggregateId: context.subjectId,
          payload: { ownerId: context.subjectId, deletedCount }
        }, session);
      }
    });
    return { deletedCount };
  }
}
