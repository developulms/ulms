import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";

export type AgentConversationStatus = "active" | "archived";
export type AgentMessageRole = "user" | "assistant" | "tool";
export type AgentApprovalStatus = "PENDING" | "APPROVED" | "REJECTED" | "EXPIRED";

export type AgentMemoryCategory = "preference" | "project_context";

export interface AgentMemory extends TenantOwnedDocument {
  _id: string;
  ownerId: string;
  title: string;
  content: string;
  category: AgentMemoryCategory;
  sourceConversationId?: string;
  status: "active";
  createdAt: Date;
  updatedAt: Date;
  expiresAt: Date;
}

export interface AgentMemoryView {
  id: string;
  title: string;
  content: string;
  category: AgentMemoryCategory;
  sourceConversationId?: string;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
}

export interface AgentApproval extends TenantOwnedDocument {
  _id: string;
  conversationId: string;
  requesterId: string;
  toolId: string;
  summary: string;
  payloadDigest: string;
  actionPayload: Readonly<Record<string, unknown>>;
  status: AgentApprovalStatus;
  createdAt: Date;
  updatedAt: Date;
  expiresAt: Date;
  decidedBy?: string;
  decidedAt?: Date;
  decisionReason?: string;
}

export interface AgentConversation extends TenantOwnedDocument {
  _id: string;
  ownerId: string;
  title: string;
  status: AgentConversationStatus;
  messageCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface AgentMessage extends TenantOwnedDocument {
  _id: string;
  conversationId: string;
  ownerId: string;
  role: AgentMessageRole;
  content: string;
  status: "received" | "processing" | "completed" | "failed" | "cancelled";
  createdAt: Date;
  executionId?: string;
  leaseOwner?: string;
  leaseUntil?: Date;
  errorCode?: "conversation_unavailable" | "provider_unconfigured" | "provider_or_execution_error" | "cancelled_by_user";
}

export interface AgentConversationSummary {
  id: string;
  title: string;
  status: AgentConversationStatus;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AgentMessageView {
  id: string;
  conversationId: string;
  role: AgentMessageRole;
  content: string;
  status: AgentMessage["status"];
  createdAt: string;
}

export function conversationSummary(value: AgentConversation): AgentConversationSummary {
  return {
    id: value._id,
    title: value.title,
    status: value.status,
    messageCount: value.messageCount,
    createdAt: value.createdAt.toISOString(),
    updatedAt: value.updatedAt.toISOString()
  };
}

export function messageView(value: AgentMessage): AgentMessageView {
  return {
    id: value._id,
    conversationId: value.conversationId,
    role: value.role,
    content: value.content,
    status: value.status,
    createdAt: value.createdAt.toISOString()
  };
}
