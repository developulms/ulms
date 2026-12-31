import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";
import type { AgentProductProfileId } from "./agent-product-profiles";

export type AgentConversationStatus = "active" | "archived";
export type AgentMessageRole = "user" | "assistant" | "tool";
export type AgentApprovalStatus = "PENDING" | "APPROVED" | "REJECTED" | "EXPIRED" | "EXECUTED";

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
  executedAt?: Date;
  executedResourceId?: string;
}

export interface AgentUsageRecord extends TenantOwnedDocument {
  _id: string;
  ownerId: string;
  conversationId: string;
  messageId: string;
  round: number;
  provider: string;
  model: string;
  providerRequestId?: string;
  usageSource: "provider-reported";
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  createdAt: Date;
}

export interface AgentConversation extends TenantOwnedDocument {
  _id: string;
  ownerId: string;
  title: string;
  productId?: AgentProductProfileId;
  status: AgentConversationStatus;
  messageCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface AgentExecutionCheckpointToolResult {
  toolCallId: string;
  content: string;
}

export interface AgentExecutionCheckpointRound {
  round: number;
  assistantContent: string;
  toolCalls: Array<{ id: string; name: string; arguments: string }>;
  toolResults: AgentExecutionCheckpointToolResult[];
}

export interface AgentExecutionCheckpoint {
  version: 1;
  rounds: AgentExecutionCheckpointRound[];
  finalResponse?: string;
  partialResponse?: string;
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
  executionCheckpoint?: AgentExecutionCheckpoint;
}

export interface AgentConversationSummary {
  id: string;
  title: string;
  productId?: AgentProductProfileId;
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
  streamingContent?: string;
}

export function conversationSummary(value: AgentConversation): AgentConversationSummary {
  return {
    id: value._id,
    title: value.title,
    ...(value.productId ? { productId: value.productId } : {}),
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
    createdAt: value.createdAt.toISOString(),
    ...(value.status === "processing" && value.executionCheckpoint?.partialResponse
      ? { streamingContent: value.executionCheckpoint.partialResponse }
      : {})
  };
}
