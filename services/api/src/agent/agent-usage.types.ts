import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";

export interface AgentUsageEvent extends TenantOwnedDocument {
  _id: string;
  ownerId: string;
  conversationId: string;
  messageId: string;
  round: number;
  model: string;
  providerRequestId?: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  occurredAt: Date;
  expiresAt: Date;
}
