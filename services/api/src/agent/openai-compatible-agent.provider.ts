import { Inject, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { AgentModelDeltaHandler, AgentModelProvider, AgentModelRequest, AgentModelResult, AgentModelToolCall } from "./agent-model.types";
import { AgentModelConfigurationService } from "./agent-model-configuration.service";

const MAX_MESSAGES = 64;
const MAX_MESSAGE_LENGTH = 16_000;
const MAX_INPUT_CHARACTERS = 64_000;
const MAX_RESPONSE_BYTES = 512 * 1024;
const MAX_TOOL_CALLS = 4;
const TOOL_NAME_PATTERN = /^[a-z][a-z0-9_.-]{1,127}$/;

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

function validateToolCall(value: unknown): AgentModelToolCall {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ServiceUnavailableException("The model provider returned an invalid tool call.");
  }
  const record = value as Record<string, unknown>;
  const fn = record.function;
  if (record.type !== "function" ||
      typeof record.id !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(record.id) ||
      !plainRecord(fn)) {
    throw new ServiceUnavailableException("The model provider returned an invalid tool call.");
  }
  const functionRecord = fn;
  if (typeof functionRecord.name !== "string" || !TOOL_NAME_PATTERN.test(functionRecord.name) ||
      typeof functionRecord.arguments !== "string" || functionRecord.arguments.length > 16_384) {
    throw new ServiceUnavailableException("The model provider returned an invalid tool call.");
  }
  return Object.freeze({ id: record.id, name: functionRecord.name, arguments: functionRecord.arguments });
}



interface StreamingToolCall {
  id?: string;
  name: string;
  arguments: string;
}

async function readBoundedEventStream(
  response: Response,
  onDelta: AgentModelDeltaHandler,
  fallbackModel: string
): Promise<AgentModelResult> {
  if (!response.body) throw new ServiceUnavailableException("The model provider returned an empty stream.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const toolParts = new Map<number, StreamingToolCall>();
  let content = "";
  let buffer = "";
  let dataLines: string[] = [];
  let totalBytes = 0;
  let complete = false;
  let model = fallbackModel;
  let providerRequestId: string | undefined;
  let usage: AgentModelResult["usage"];

  const consumeData = async (data: string): Promise<void> => {
    if (data === "[DONE]") {
      complete = true;
      return;
    }
    let payload: unknown;
    try { payload = JSON.parse(data); }
    catch { throw new ServiceUnavailableException("The model provider returned an invalid streaming event."); }
    if (!plainRecord(payload)) throw new ServiceUnavailableException("The model provider returned an invalid streaming event.");
    if (plainRecord(payload.error)) throw new ServiceUnavailableException("The configured model provider stream failed.");
    if (typeof payload.id === "string") providerRequestId = payload.id.slice(0, 128);
    if (typeof payload.model === "string") model = payload.model.slice(0, 128);
    if (plainRecord(payload.usage)) {
      usage = {
        ...(Number.isSafeInteger(payload.usage.prompt_tokens) ? { inputTokens: payload.usage.prompt_tokens as number } : {}),
        ...(Number.isSafeInteger(payload.usage.completion_tokens) ? { outputTokens: payload.usage.completion_tokens as number } : {}),
        ...(Number.isSafeInteger(payload.usage.total_tokens) ? { totalTokens: payload.usage.total_tokens as number } : {})
      };
    }
    const choices = payload.choices;
    if (!Array.isArray(choices) || !choices.length || !plainRecord(choices[0])) return;
    const delta = choices[0].delta;
    if (!plainRecord(delta)) return;
    if (typeof delta.content === "string" && delta.content.length) {
      content += delta.content;
      if (content.length > 64_000) throw new ServiceUnavailableException("The model provider returned an oversized streaming completion.");
      await onDelta(delta.content);
    }
    if (Array.isArray(delta.tool_calls)) {
      for (let position = 0; position < delta.tool_calls.length; position += 1) {
        const part = delta.tool_calls[position];
        if (!plainRecord(part)) throw new ServiceUnavailableException("The model provider returned an invalid streaming tool call.");
        const index = Number.isSafeInteger(part.index) ? part.index as number : position;
        if (index < 0 || index >= MAX_TOOL_CALLS) throw new ServiceUnavailableException("The model provider returned too many streaming tool calls.");
        const current: StreamingToolCall = toolParts.get(index) ?? { name: "", arguments: "" };
        if (typeof part.id === "string") current.id = part.id;
        if (plainRecord(part.function)) {
          if (typeof part.function.name === "string") current.name += part.function.name;
          if (typeof part.function.arguments === "string") current.arguments += part.function.arguments;
        }
        if (current.name.length > 128 || current.arguments.length > 16_384 ||
            (current.id !== undefined && current.id.length > 128)) {
          throw new ServiceUnavailableException("The model provider returned an oversized streaming tool call.");
        }
        toolParts.set(index, current);
      }
    }
  };

  const consumeLine = async (rawLine: string): Promise<void> => {
    const line = rawLine.endsWith("\r") ? rawLine.slice(0, -1) : rawLine;
    if (line === "") {
      if (dataLines.length) {
        await consumeData(dataLines.join("\n"));
        dataLines = [];
      }
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trimStart());
    }
  };

  try {
    while (!complete) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_RESPONSE_BYTES) {
        throw new ServiceUnavailableException("The model provider stream exceeded the configured response limit.");
      }
      buffer += decoder.decode(value, { stream: true });
      let newline = buffer.indexOf("\n");
      while (newline >= 0) {
        const line = buffer.slice(0, newline);
        buffer = buffer.slice(newline + 1);
        await consumeLine(line);
        if (complete) break;
        newline = buffer.indexOf("\n");
      }
    }
    buffer += decoder.decode();
    if (!complete && buffer.length) await consumeLine(buffer);
    if (!complete && dataLines.length) await consumeData(dataLines.join("\n"));
    if (!complete) throw new ServiceUnavailableException("The model provider stream ended before completion.");
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    throw error;
  } finally {
    reader.releaseLock();
  }

  const parsedCalls = [...toolParts.entries()].sort((a, b) => a[0] - b[0]).map(([, part]) =>
    validateToolCall({
      id: part.id,
      type: "function",
      function: { name: part.name, arguments: part.arguments }
    })
  );
  if (new Set(parsedCalls.map(call => call.id)).size !== parsedCalls.length) {
    throw new ServiceUnavailableException("The model provider returned duplicate tool-call identifiers.");
  }
  const normalizedContent = content.trim();
  if ((!normalizedContent && parsedCalls.length === 0) || normalizedContent.length > 64_000) {
    throw new ServiceUnavailableException("The configured model provider returned an empty or oversized completion.");
  }
  return Object.freeze({
    content: normalizedContent,
    model,
    ...(providerRequestId ? { providerRequestId } : {}),
    ...(usage ? { usage: Object.freeze(usage) } : {}),
    ...(parsedCalls.length ? { toolCalls: Object.freeze(parsedCalls) } : {})
  });
}

function validateRequest(request: AgentModelRequest): void {
  if (!request || !Array.isArray(request.messages) ||
      Object.getPrototypeOf(request.messages) !== Array.prototype ||
      request.messages.length < 1 || request.messages.length > MAX_MESSAGES) {
    throw new ServiceUnavailableException("The agent request is outside the supported message limits.");
  }
  let total = 0;
  for (const message of request.messages) {
    if (!message || !["system", "user", "assistant", "tool"].includes(message.role) ||
        typeof message.content !== "string" || message.content.length > MAX_MESSAGE_LENGTH ||
        (message.role !== "assistant" && !message.content.trim())) {
      throw new ServiceUnavailableException("The agent request contains an invalid message.");
    }
    if (message.role === "tool" && (!message.toolCallId || !/^[A-Za-z0-9_-]{1,128}$/.test(message.toolCallId))) {
      throw new ServiceUnavailableException("The agent request contains an invalid tool result.");
    }
    if (message.toolCalls && (message.role !== "assistant" || message.toolCalls.length < 1 ||
        message.toolCalls.length > MAX_TOOL_CALLS)) {
      throw new ServiceUnavailableException("The agent request contains invalid assistant tool calls.");
    }
    total += message.content.length;
    if (message.toolCalls) {
      for (const call of message.toolCalls) {
        if (!call || typeof call.id !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(call.id) ||
            typeof call.name !== "string" || !TOOL_NAME_PATTERN.test(call.name) ||
            typeof call.arguments !== "string" || call.arguments.length > 16_384) {
          throw new ServiceUnavailableException("The agent request contains an invalid tool call.");
        }
        total += call.id.length + call.name.length + call.arguments.length;
      }
    }
    if (total > MAX_INPUT_CHARACTERS) {
      throw new ServiceUnavailableException("The agent request exceeds the input budget.");
    }
  }
  if (request.tools !== undefined) {
    if (!Array.isArray(request.tools) || request.tools.length > 16) {
      throw new ServiceUnavailableException("The agent tool definitions exceed supported limits.");
    }
    const names = new Set<string>();
    for (const tool of request.tools) {
      const fn = tool?.function;
      const schema = fn && plainRecord(fn.parameters) ? JSON.stringify(fn.parameters) : undefined;
      if (!tool || tool.type !== "function" || !fn ||
          typeof fn.name !== "string" || !TOOL_NAME_PATTERN.test(fn.name) ||
          typeof fn.description !== "string" || !fn.description.trim() || fn.description.length > 512 ||
          !plainRecord(fn.parameters) || typeof schema !== "string" || schema.length > 16_384 ||
          names.has(fn.name)) {
        throw new ServiceUnavailableException("The agent tool definitions exceed supported limits.");
      }
      names.add(fn.name);
    }
  }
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

  async generateStream(request: AgentModelRequest, onDelta: AgentModelDeltaHandler): Promise<AgentModelResult> {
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
    const messages = request.messages.map(message => ({
      role: message.role,
      content: message.content,
      ...(message.toolCallId ? { tool_call_id: message.toolCallId } : {}),
      ...(message.toolCalls ? { tool_calls: message.toolCalls.map(call => ({
        id: call.id,
        type: "function",
        function: { name: call.name, arguments: call.arguments }
      })) } : {})
    }));
    let response: Response;
    try {
      response = await this.fetcher(endpoint, {
        method: "POST",
        headers: {
          authorization: "Bearer " + config.apiKey,
          "content-type": "application/json",
          accept: "text/event-stream",
          ...(request.idempotencyKey ? { "idempotency-key": request.idempotencyKey } : {})
        },
        body: JSON.stringify({
          model: config.model,
          messages,
          ...(request.tools?.length ? { tools: request.tools, tool_choice: "auto" } : {}),
          max_tokens: Math.min(request.maxOutputTokens ?? config.maxOutputTokens, config.maxOutputTokens),
          stream: true,
          stream_options: { include_usage: true }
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
          : "The configured model provider rejected the streaming request."
      );
    }
    return readBoundedEventStream(response, onDelta, config.model);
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
    const messages = request.messages.map(message => ({
      role: message.role,
      content: message.content,
      ...(message.toolCallId ? { tool_call_id: message.toolCallId } : {}),
      ...(message.toolCalls ? { tool_calls: message.toolCalls.map(call => ({
        id: call.id,
        type: "function",
        function: { name: call.name, arguments: call.arguments }
      })) } : {})
    }));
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
          messages,
          ...(request.tools?.length ? {
            tools: request.tools,
            tool_choice: "auto"
          } : {}),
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

    if (!payload || typeof payload !== "object") {
      throw new ServiceUnavailableException("The configured model provider returned an invalid response.");
    }
    const record = payload as Record<string, unknown>;
    const choices = record.choices;
    if (!Array.isArray(choices) || !choices[0] || typeof choices[0] !== "object") {
      throw new ServiceUnavailableException("The configured model provider returned no completion choice.");
    }
    const choice = choices[0] as Record<string, unknown>;
    const message = choice.message;
    if (!message || typeof message !== "object") {
      throw new ServiceUnavailableException("The configured model provider returned an unsupported completion format.");
    }
    const messageRecord = message as Record<string, unknown>;
    const rawCalls = messageRecord.tool_calls;
    let toolCalls: readonly AgentModelToolCall[] | undefined;
    if (rawCalls !== undefined) {
      if (!Array.isArray(rawCalls) || rawCalls.length < 1 || rawCalls.length > MAX_TOOL_CALLS) {
        throw new ServiceUnavailableException("The configured model provider returned an invalid number of tool calls.");
      }
      const parsedCalls = rawCalls.map(validateToolCall);
      if (new Set(parsedCalls.map(call => call.id)).size !== parsedCalls.length) {
        throw new ServiceUnavailableException("The configured model provider returned duplicate tool-call identifiers.");
      }
      toolCalls = Object.freeze(parsedCalls);
    }
    const content = typeof messageRecord.content === "string" ? messageRecord.content.trim() : "";
    if ((!content && !toolCalls) || content.length > 64_000) {
      throw new ServiceUnavailableException("The configured model provider returned an empty or oversized completion.");
    }
    const usageRecord = record.usage && typeof record.usage === "object"
      ? record.usage as Record<string, unknown>
      : undefined;
    const usage = usageRecord ? {
      ...(Number.isSafeInteger(usageRecord.prompt_tokens) ? { inputTokens: usageRecord.prompt_tokens as number } : {}),
      ...(Number.isSafeInteger(usageRecord.completion_tokens) ? { outputTokens: usageRecord.completion_tokens as number } : {}),
      ...(Number.isSafeInteger(usageRecord.total_tokens) ? { totalTokens: usageRecord.total_tokens as number } : {})
    } : undefined;

    return Object.freeze({
      content,
      model: typeof record.model === "string" ? record.model.slice(0, 128) : config.model,
      ...(typeof record.id === "string" ? { providerRequestId: record.id.slice(0, 128) } : {}),
      ...(usage ? { usage: Object.freeze(usage) } : {}),
      ...(toolCalls ? { toolCalls } : {})
    });
  }
}
