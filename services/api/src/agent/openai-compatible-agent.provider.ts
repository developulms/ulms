import { Inject, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { AgentModelConfigurationService } from "./agent-model-configuration.service";
import { AgentModelProvider, AgentModelRequest, AgentModelResult } from "./agent-model.types";

const MAX_MESSAGES = 64;
const MAX_MESSAGE_LENGTH = 16_000;
const MAX_INPUT_CHARACTERS = 64_000;
const MAX_RESPONSE_BYTES = 512 * 1024;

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
    if (!message || !["system", "user", "assistant"].includes(message.role) ||
        typeof message.content !== "string" || !message.content.trim() ||
        message.content.length > MAX_MESSAGE_LENGTH) {
      throw new ServiceUnavailableException("The agent request contains an invalid message.");
    }
    total += message.content.length;
    if (total > MAX_INPUT_CHARACTERS) {
      throw new ServiceUnavailableException("The agent request exceeds the input budget.");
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
          messages: request.messages,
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
    if (!message || typeof message !== "object" ||
        typeof (message as Record<string, unknown>).content !== "string") {
      throw new ServiceUnavailableException("The configured model provider returned an unsupported completion format.");
    }

    const content = ((message as Record<string, unknown>).content as string).trim();
    if (!content || content.length > 64_000) {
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
      ...(usage ? { usage: Object.freeze(usage) } : {})
    });
  }
}
