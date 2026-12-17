import { Inject, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { AgentModelConfigurationService } from "./agent-model-configuration.service";
import {
  AgentModelProvider,
  AgentModelRequest,
  AgentModelResult,
  AgentModelToolCall
} from "./agent-model.types";

const MAX_MESSAGES = 64;
const MAX_MESSAGE_LENGTH = 16_000;
const MAX_INPUT_CHARACTERS = 64_000;
const MAX_RESPONSE_BYTES = 512 * 1024;
const MAX_TOOLS = 16;
const MAX_TOOL_CALLS = 8;
const MAX_TOOL_ARGUMENTS = 16_384;

function plainRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

async function readBoundedJson(response: Response): Promise<unknown> {
  if (!response.body) throw new Error("The model provider returned an empty response.");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_RESPONSE_BYTES) {
        await reader.cancel();
        throw new Error("The model provider response exceeded the configured response limit.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder().decode(bytes));
}

function validateRequest(request: AgentModelRequest): void {
  if (!request || !Array.isArray(request.messages) ||
      Object.getPrototypeOf(request.messages) !== Array.prototype ||
      request.messages.length < 1 || request.messages.length > MAX_MESSAGES) {
    throw new ServiceUnavailableException("The agent request is outside the supported message limits.");
  }
  let total = 0;
  for (const message of request.messages) {
    const validRole = message && ["system", "user", "assistant", "tool"].includes(message.role);
    const contentValid = typeof message?.content === "string" &&
      message.content.length <= MAX_MESSAGE_LENGTH &&
      (message.content.trim().length > 0 ||
        (message.role === "assistant" && Array.isArray(message.toolCalls) && message.toolCalls.length > 0));
    if (!validRole || !contentValid ||
        (message.role === "tool" && (typeof message.toolCallId !== "string" || !/^[A-Za-z0-9._:-]{1,128}$/.test(message.toolCallId))) ||
        (message.role !== "tool" && message.toolCallId !== undefined)) {
      throw new ServiceUnavailableException("The agent request contains an invalid message.");
    }
    total += message.content.length;
    if (total > MAX_INPUT_CHARACTERS) {
      throw new ServiceUnavailableException("The agent request exceeds the input budget.");
    }
  }
  if (request.tools !== undefined) {
    if (!Array.isArray(request.tools) || request.tools.length > MAX_TOOLS) {
      throw new ServiceUnavailableException("The agent tool definition set exceeds its supported limit.");
    }
    const names = new Set<string>();
    for (const tool of request.tools) {
      const fn = tool?.function;
      const serializedParameters = fn && plainRecord(fn.parameters) ? JSON.stringify(fn.parameters) : undefined;
      if (tool?.type !== "function" || !fn ||
          typeof fn.name !== "string" || !/^[a-z][a-z0-9_.-]{2,127}$/.test(fn.name) ||
          typeof fn.description !== "string" || !fn.description.trim() || fn.description.length > 512 ||
          !plainRecord(fn.parameters) || typeof serializedParameters !== "string" ||
          serializedParameters.length > 16_384 || names.has(fn.name)) {
        throw new ServiceUnavailableException("The agent request contains an invalid tool definition.");
      }
      names.add(fn.name);
    }
  }
}

function parseToolCalls(value: unknown): readonly AgentModelToolCall[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_TOOL_CALLS) {
    throw new ServiceUnavailableException("The model provider returned an invalid tool-call list.");
  }
  const ids = new Set<string>();
  const calls: AgentModelToolCall[] = [];
  for (const item of value) {
    if (!plainRecord(item) || typeof item.id !== "string" ||
        !/^[A-Za-z0-9._:-]{1,128}$/.test(item.id) || ids.has(item.id) ||
        item.type !== "function" || !plainRecord(item.function) ||
        typeof item.function.name !== "string" ||
        !/^[a-z][a-z0-9_.-]{2,127}$/.test(item.function.name) ||
        typeof item.function.arguments !== "string" ||
        item.function.arguments.length > MAX_TOOL_ARGUMENTS) {
      throw new ServiceUnavailableException("The model provider returned an invalid tool call.");
    }
    let parsed: unknown;
    try { parsed = JSON.parse(item.function.arguments); }
    catch { throw new ServiceUnavailableException("The model provider returned malformed tool arguments."); }
    if (!plainRecord(parsed) || Object.keys(parsed).length > 32) {
      throw new ServiceUnavailableException("The model provider returned unsupported tool arguments.");
    }
    ids.add(item.id);
    calls.push(Object.freeze({
      id: item.id,
      type: "function",
      function: Object.freeze({ name: item.function.name, arguments: item.function.arguments })
    }));
  }
  return Object.freeze(calls);
}

@Injectable()
export class OpenAiCompatibleAgentProvider implements AgentModelProvider {
  constructor(
    private readonly configuration: AgentModelConfigurationService,
    @Inject("ULMS_AGENT_FETCH") private readonly fetcher: typeof fetch = fetch
  ) {}

  isConfigured(): boolean {
    return this.configuration.current !== null;
  }

  async generate(request: AgentModelRequest): Promise<AgentModelResult> {
    validateRequest(request);
    const config = this.configuration.current;
    if (!config) {
      throw new ServiceUnavailableException("Agent response generation is disabled until a model provider is configured.");
    }

    if (request.idempotencyKey !== undefined &&
        (typeof request.idempotencyKey !== "string" || !/^[A-Za-z0-9._:-]{1,128}$/.test(request.idempotencyKey))) {
      throw new ServiceUnavailableException("The requested idempotency key is invalid.");
    }
    if (request.maxOutputTokens !== undefined &&
        (!Number.isSafeInteger(request.maxOutputTokens) || request.maxOutputTokens < 1)) {
      throw new ServiceUnavailableException("The requested output-token budget is invalid.");
    }
    const endpoint = config.baseUrl + "/v1/chat/completions";
    const timeout = AbortSignal.timeout(config.timeoutMs);
    const signal = request.signal ? AbortSignal.any([request.signal, timeout]) : timeout;
    let response: Response;
    try {
      response = await this.fetcher(endpoint, {
        method: "POST",
        headers: {
          authorization: "Bearer " + config.apiKey,
          "content-type": "application/json",
          accept: "application/json",
          ...(request.idempotencyKey ? { "idempotency-key": request.idempotencyKey } : {})
        },
        body: JSON.stringify({
          model: config.model,
          messages: request.messages.map(message => ({
            role: message.role,
            content: message.role === "assistant" && message.toolCalls?.length && !message.content
              ? null
              : message.content,
            ...(message.toolCallId ? { tool_call_id: message.toolCallId } : {}),
            ...(message.toolCalls ? { tool_calls: message.toolCalls } : {})
          })),
          ...(request.tools?.length ? { tools: request.tools, tool_choice: "auto" } : {}),
          max_tokens: Math.min(request.maxOutputTokens ?? config.maxOutputTokens, config.maxOutputTokens),
          stream: false
        }),
        redirect: "error",
        credentials: "omit",
        cache: "no-store",
        signal
      });
    } catch {
      throw new ServiceUnavailableException("The configured model provider request failed or timed out.");
    }

    if (!response.ok) {
      throw new ServiceUnavailableException(
        response.status === 429
          ? "The configured model provider rate limit was reached."
          : "The configured model provider rejected the request."
      );
    }

    let payload: unknown;
    try { payload = await readBoundedJson(response); }
    catch {
      throw new ServiceUnavailableException("The configured model provider returned an invalid or oversized response.");
    }

    if (!plainRecord(payload)) {
      throw new ServiceUnavailableException("The configured model provider returned an invalid response.");
    }
    const choices = payload.choices;
    if (!Array.isArray(choices) || !plainRecord(choices[0])) {
      throw new ServiceUnavailableException("The configured model provider returned no completion choice.");
    }
    const message = choices[0].message;
    if (!plainRecord(message)) {
      throw new ServiceUnavailableException("The configured model provider returned an unsupported completion format.");
    }
    const toolCalls = parseToolCalls(message.tool_calls);
    const rawContent = message.content;
    const content = typeof rawContent === "string" ? rawContent.trim() : "";
    if ((!content && !toolCalls?.length) || content.length > 64_000) {
      throw new ServiceUnavailableException("The configured model provider returned an empty or oversized completion.");
    }
    const usageRecord = plainRecord(payload.usage) ? payload.usage : undefined;
    const usage = usageRecord ? {
      ...(Number.isSafeInteger(usageRecord.prompt_tokens) ? { inputTokens: usageRecord.prompt_tokens as number } : {}),
      ...(Number.isSafeInteger(usageRecord.completion_tokens) ? { outputTokens: usageRecord.completion_tokens as number } : {}),
      ...(Number.isSafeInteger(usageRecord.total_tokens) ? { totalTokens: usageRecord.total_tokens as number } : {})
    } : undefined;

    return Object.freeze({
      content,
      ...(toolCalls ? { toolCalls } : {}),
      model: typeof payload.model === "string" ? payload.model.slice(0, 128) : config.model,
      ...(typeof payload.id === "string" ? { providerRequestId: payload.id.slice(0, 128) } : {}),
      ...(usage ? { usage: Object.freeze(usage) } : {})
    });
  }
}
