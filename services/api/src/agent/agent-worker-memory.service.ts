import { Injectable } from "@nestjs/common";
import { AgentWorkerMongoService } from "./agent-worker-mongo.service";
import { AgentMemoryCategory } from "./agent.types";

export interface AgentMemoryContext {
  readonly id: string;
  readonly category: AgentMemoryCategory;
  readonly title: string;
  readonly content: string;
  readonly updatedAt: string;
  readonly sourceConversationId?: string;
}

const MAX_MEMORIES = 20;
const MAX_CONTEXT_CHARACTERS = 5_000;

@Injectable()
export class AgentWorkerMemoryService {
  constructor(private readonly mongo: AgentWorkerMongoService) {}

  async listForOwner(tenantId: string, ownerId: string): Promise<readonly AgentMemoryContext[]> {
    if (!this.mongo.isConnected || !tenantId || !ownerId) return [];
    const rows = await this.mongo.db.collection("agent_memories").find({
      tenantId,
      ownerId,
      status: "active",
      expiresAt: { $gt: new Date() }
    }, {
      projection: {
        _id: 1, category: 1, title: 1, content: 1,
        updatedAt: 1, sourceConversationId: 1
      },
      maxTimeMS: 5000
    }).sort({ updatedAt: -1, _id: -1 }).limit(MAX_MEMORIES).toArray();

    const result: AgentMemoryContext[] = [];
    let remaining = MAX_CONTEXT_CHARACTERS;
    for (const row of rows) {
      if ((row.category !== "preference" && row.category !== "project_context") ||
          typeof row.title !== "string" || typeof row.content !== "string" ||
          !(row.updatedAt instanceof Date) || row.content.length === 0) continue;
      const required = String(row._id).length + row.category.length + row.title.length + row.content.length +\n        row.updatedAt.toISOString().length + (typeof row.sourceConversationId === "string" ? row.sourceConversationId.length : 0) + 64;
      if (required > remaining) continue;
      result.push(Object.freeze({
        id: String(row._id),
        category: row.category,
        title: row.title.slice(0, 80),
        content: row.content.slice(0, 1200),
        updatedAt: row.updatedAt.toISOString(),
        ...(typeof row.sourceConversationId === "string"
          ? { sourceConversationId: row.sourceConversationId }
          : {})
      }));
      remaining -= required;
    }
    return Object.freeze(result);
  }
}
