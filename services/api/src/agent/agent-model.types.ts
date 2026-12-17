export type AgentModelRole = "system" | "user" | "assistant" | "tool";

export interface AgentModelToolCall {
  readonly id: string;
  readonly name: string;
  readonly arguments: string;
}

export interface AgentModelMessage {
  readonly role: AgentModelRole;
  readonly content: string;
  readonly toolCallId?: string;
  readonly toolCalls?: readonly AgentModelToolCall[];
}

export interface AgentModelToolDefinition {
  readonly type: "function";
  readonly function: {
    readonly name: string;
    readonly description: string;
    readonly parameters: Readonly<Record<string, unknown>>;
  };
}

export interface AgentModelRequest {
  readonly messages: readonly AgentModelMessage[];
  readonly tools?: readonly AgentModelToolDefinition[];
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
  readonly toolCalls?: readonly AgentModelToolCall[];
}

export type AgentModelDeltaHandler = (delta: string) => void | Promise<void>;

export interface AgentModelProvider {
  isConfigured(): boolean;
  generate(request: AgentModelRequest): Promise<AgentModelResult>;
  generateStream?(request: AgentModelRequest, onDelta: AgentModelDeltaHandler): Promise<AgentModelResult>;
}

export const AGENT_MODEL_PROVIDER = Symbol("AGENT_MODEL_PROVIDER");
