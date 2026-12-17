export type AgentModelRole = "system" | "user" | "assistant";

export interface AgentModelMessage {
  readonly role: AgentModelRole;
  readonly content: string;
}

export interface AgentModelRequest {
  readonly messages: readonly AgentModelMessage[];
  readonly maxOutputTokens?: number;
  readonly idempotencyKey?: string;
  readonly signal?: AbortSignal;
}

export interface AgentModelUsage {
  readonly inputTokens?: number;
  readonly outputTokens?: number;
  readonly totalTokens?: number;
}

export interface AgentModelResult {
  readonly content: string;
  readonly model: string;
  readonly providerRequestId?: string;
  readonly usage?: AgentModelUsage;
}

export interface AgentModelProvider {
  isConfigured(): boolean;
  generate(request: AgentModelRequest): Promise<AgentModelResult>;
}

export const AGENT_MODEL_PROVIDER = Symbol("AGENT_MODEL_PROVIDER");
