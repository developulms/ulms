import { ForbiddenException, Inject, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { createHmac, randomUUID } from "node:crypto";
import { AgentModelToolDefinition } from "./agent-model.types";

const LIST_PATH = "/agent/internal/tools";
const EXECUTE_PATH = "/agent/internal/tools/execute";
const MAX_RESPONSE_BYTES = 256 * 1024;

export interface AgentToolInvocation {
  readonly messageId: string;
  readonly conversationId: string;
  readonly tenantId: string;
  readonly subjectId: string;
  readonly executionId: string;
  readonly leaseOwner: string;
  readonly toolCallId: string;
  readonly toolId: string;
  readonly input: Readonly<Record<string, unknown>>;
}

function plainRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

async function readBoundedJson(response: Response): Promise<unknown> {
  if (!response.body) throw new Error("The internal agent-tool API returned an empty response.");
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
        throw new Error("The internal agent-tool response exceeded its size limit.");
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

@Injectable()
export class AgentToolExecutionClient {
  constructor(@Inject("ULMS_AGENT_FETCH") private readonly fetcher: typeof fetch = fetch) {}

  private configuration(): { baseUrl: string; secret: string } | null {
    const rawUrl = process.env.ULMS_AGENT_INTERNAL_API_BASE_URL?.trim();
    const secret = process.env.ULMS_AGENT_INTERNAL_TOOL_SECRET;
    if (!rawUrl || !secret || secret !== secret.trim() || secret.length < 32 || secret.length > 4096) {
      return null;
    }
    let url: URL;
    try { url = new URL(rawUrl); }
    catch { throw new ServiceUnavailableException("ULMS_AGENT_INTERNAL_API_BASE_URL is invalid."); }
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash ||
        !url.pathname.replace(/\/$/, "").endsWith("/api")) {
      throw new ServiceUnavailableException("The internal agent API must use HTTPS, include the /api prefix and contain no embedded credentials.");
    }
    return { baseUrl: url.toString().replace(/\/$/, ""), secret };
  }

  private async request(
    method: "GET" | "POST",
    path: string,
    body?: string
  ): Promise<unknown> {
    const config = this.configuration();
    if (!config) return null;
    const timestamp = String(Date.now());
    const nonce = randomUUID();
    const signature = createHmac("sha256", config.secret)
      .update(timestamp + "\n" + nonce + "\n" + method + "\n" + path + "\n" + (body ?? ""), "utf8")
      .digest("hex");
    const timeout = AbortSignal.timeout(15_000);
    let response: Response;
    try {
      response = await this.fetcher(config.baseUrl + path, {
        method,
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          "x-ulms-agent-timestamp": timestamp,
          "x-ulms-agent-nonce": nonce,
          "x-ulms-agent-signature": signature
        },
        ...(body === undefined ? {} : { body }),
        redirect: "error",
        credentials: "omit",
        cache: "no-store",
        signal: timeout
      });
    } catch {
      throw new ServiceUnavailableException("The internal ULMS agent-tool request failed or timed out.");
    }
    if (!response.ok) {
      if (response.status === 400 || response.status === 403) {
        throw new ForbiddenException("The current user is not authorized to execute this agent tool.");
      }
      throw new ServiceUnavailableException("The internal ULMS agent-tool service rejected the request.");
    }
    try { return await readBoundedJson(response); }
    catch {
      throw new ServiceUnavailableException("The internal ULMS agent-tool service returned an invalid or oversized response.");
    }
  }

  async listTools(): Promise<readonly AgentModelToolDefinition[]> {
    const result = await this.request("GET", LIST_PATH);
    if (result === null) return Object.freeze([]);
    if (!Array.isArray(result) || result.length > 16) {
      throw new ServiceUnavailableException("The internal ULMS agent-tool registry returned an invalid tool list.");
    }
    const tools: AgentModelToolDefinition[] = [];
    const names = new Set<string>();
    for (const item of result) {
      if (!plainRecord(item) || typeof item.id !== "string" ||
          !/^[a-z][a-z0-9_.-]{2,127}$/.test(item.id) ||
          typeof item.description !== "string" || item.description.length > 512 ||
          item.sideEffect !== false || !plainRecord(item.inputSchema) ||
          item.inputSchema.type !== "object" || item.inputSchema.additionalProperties !== false ||
          names.has(item.id)) {
        throw new ServiceUnavailableException("The internal ULMS agent-tool registry returned an invalid tool definition.");
      }
      names.add(item.id);
      tools.push(Object.freeze({
        type: "function",
        function: Object.freeze({
          name: item.id,
          description: item.description,
          parameters: item.inputSchema
        })
      }));
    }
    return Object.freeze(tools);
  }

  async execute(invocation: AgentToolInvocation): Promise<unknown> {
    const body = JSON.stringify(invocation);
    if (typeof body !== "string" || Buffer.byteLength(body, "utf8") > 24 * 1024) {
      throw new ServiceUnavailableException("The agent-tool request exceeded its payload limit.");
    }
    const result = await this.request("POST", EXECUTE_PATH, body);
    if (result === null) {
      throw new ServiceUnavailableException("The internal ULMS agent-tool service is not configured.");
    }
    if (!plainRecord(result) || result.toolId !== invocation.toolId ||
        !Array.isArray(result.items) || result.items.length > 100) {
      throw new ServiceUnavailableException("The internal ULMS agent-tool service returned an invalid result.");
    }
    return result;
  }
}
