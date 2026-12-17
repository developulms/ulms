import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";

export type AgentMemoryCategory = "preference" | "profile" | "project" | "other";

export interface AgentMemoryPreference extends TenantOwnedDocument {
  _id: string;
  ownerId: string;
  enabled: boolean;
  updatedAt: Date;
  memoryRevision?: number;
}

export interface AgentMemoryRecord extends TenantOwnedDocument {
  _id: string;
  ownerId: string;
  content: string;
  category: AgentMemoryCategory;
  createdAt: Date;
  expiresAt: Date;
}

export interface AgentMemoryView {
  id: string;
  content: string;
  category: AgentMemoryCategory;
  createdAt: string;
  expiresAt: string;
}

export function agentMemoryView(memory: AgentMemoryRecord): AgentMemoryView {
  return {
    id: memory._id,
    content: memory.content,
    category: memory.category,
    createdAt: memory.createdAt.toISOString(),
    expiresAt: memory.expiresAt.toISOString()
  };
}
