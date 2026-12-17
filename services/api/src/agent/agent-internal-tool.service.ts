import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException
} from "@nestjs/common";
import { createHmac, timingSafeEqual } from "node:crypto";
import { TRUSTED_IDENTITY_DIRECTORY, TrustedIdentityDirectory } from "../authentication/trusted-identity-directory";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";
import { AgentConversation, AgentMessage } from "./agent.types";
import { AgentToolRegistryService } from "./agent-tool-registry.service";

const LIST_PATH = "/agent/internal/tools";
const EXECUTE_PATH = "/agent/internal/tools/execute";
const MAX_CLOCK_SKEW_MS = 30_000;
const MAX_BODY_BYTES = 24 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

interface AgentToolRequestNonce extends TenantOwnedDocument {
  readonly _id: string;
  readonly ownerId: string;
  readonly messageId: string;
  readonly createdAt: Date;
  readonly expiresAt: Date;
}

export interface AgentToolExecutionEnvelope {
  readonly messageId: string;
  readonly conversationId: string;
  readonly tenantId: string;
  readonly subjectId: string;
  readonly executionId: string;
  readonly leaseOwner: string;
  readonly toolCallId: string;
  readonly toolId: string;
  readonly input: unknown;
}

function plainRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function boundedIdentifier(value: unknown, maximum = 128): value is string {
  return typeof value === "string" && value.length > 0 &&
    value.length <= maximum && value === value.trim();
}

function validateEnvelope(value: unknown): AgentToolExecutionEnvelope {
  if (!plainRecord(value)) throw new BadRequestException("A JSON tool execution envelope is required.");
  const allowed = new Set([
    "messageId", "conversationId", "tenantId", "subjectId", "executionId",
    "leaseOwner", "toolCallId", "toolId", "input"
  ]);
  const keys = Reflect.ownKeys(value);
  if (keys.some(key => typeof key !== "string" || !allowed.has(key)) ||
      keys.length !== allowed.size) {
    throw new BadRequestException("The tool execution envelope contains missing or unsupported fields.");
  }
  for (const key of keys as string[]) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
      throw new BadRequestException("The tool execution envelope must contain plain JSON data.");
    }
  }
  const fields = ["messageId", "conversationId", "tenantId", "subjectId", "executionId", "leaseOwner", "toolCallId", "toolId"] as const;
  for (const key of fields) {
    if (!boundedIdentifier(value[key], key === "leaseOwner" ? 256 : 128)) {
      throw new BadRequestException("The tool execution envelope contains an invalid identifier.");
    }
  }
  if (!UUID.test(value.messageId as string) ||
      !UUID.test(value.conversationId as string) ||
      !UUID.test(value.executionId as string) ||
      !/^[A-Za-z0-9._:-]{1,128}$/.test(value.toolCallId as string) ||
      !/^[a-z][a-z0-9_.-]{2,127}$/.test(value.toolId as string) ||
      !plainRecord(value.input)) {
    throw new BadRequestException("The tool execution envelope is outside its supported limits.");
  }
  const inputKeys = Reflect.ownKeys(value.input);
  if (inputKeys.length > 32 || inputKeys.some(key => typeof key !== "string")) {
    throw new BadRequestException("The tool input contains unsupported properties.");
  }
  for (const key of inputKeys as string[]) {
    const descriptor = Object.getOwnPropertyDescriptor(value.input, key);
    const item = descriptor?.value;
    if (!key || key.length > 64 || !descriptor?.enumerable ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        !(typeof item === "boolean" ||
          (typeof item === "string" && item.length <= 512) ||
          (typeof item === "number" && Number.isFinite(item)))) {
      throw new BadRequestException("The tool input must contain bounded scalar JSON values.");
    }
  }
  const serializedEnvelope = JSON.stringify(value);
  if (typeof serializedEnvelope !== "string" ||
      Buffer.byteLength(serializedEnvelope, "utf8") > MAX_BODY_BYTES) {
    throw new BadRequestException("The tool execution envelope is outside its supported limits.");
  }
  return value as unknown as AgentToolExecutionEnvelope;
}

@Injectable()
export class AgentInternalToolService {
  constructor(
    @Inject(TRUSTED_IDENTITY_DIRECTORY) private readonly identities: TrustedIdentityDirectory,
    private readonly tenantContext: TenantContextService,
    private readonly collections: TenantMongoCollectionFactory,
    private readonly tools: AgentToolRegistryService
  ) {}

  private secret(): string {
    const secret = process.env.ULMS_AGENT_INTERNAL_TOOL_SECRET;
    if (!secret || secret !== secret.trim() || secret.length < 32 || secret.length > 4096) {
      throw new ServiceUnavailableException("The internal agent-tool service is not configured.");
    }
    return secret;
  }

  private verifySignature(
    method: "GET" | "POST",
    path: string,
    body: string,
    timestamp: string | undefined,
    nonce: string | undefined,
    signature: string | undefined
  ): void {
    if (!timestamp || !/^\d{13}$/.test(timestamp) ||
        Math.abs(Date.now() - Number(timestamp)) > MAX_CLOCK_SKEW_MS ||
        !nonce || !UUID.test(nonce) ||
        !signature || !/^[a-f0-9]{64}$/.test(signature)) {
      throw new UnauthorizedException("The internal agent-tool request is not authenticated.");
    }
    const expected = createHmac("sha256", this.secret())
      .update(timestamp + "\n" + nonce + "\n" + method + "\n" + path + "\n" + body, "utf8")
      .digest();
    const supplied = Buffer.from(signature, "hex");
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
      throw new UnauthorizedException("The internal agent-tool request is not authenticated.");
    }
  }

  listTools(timestamp?: string, nonce?: string, signature?: string) {
    this.verifySignature("GET", LIST_PATH, "", timestamp, nonce, signature);
    return this.tools.listTools();
  }

  async execute(
    rawEnvelope: unknown,
    timestamp?: string,
    nonce?: string,
    signature?: string
  ) {
    const envelope = validateEnvelope(rawEnvelope);
    const body = JSON.stringify(envelope);
    if (typeof body !== "string" || Buffer.byteLength(body, "utf8") > MAX_BODY_BYTES) {
      throw new BadRequestException("The tool execution envelope is outside its supported limits.");
    }
    this.verifySignature("POST", EXECUTE_PATH, body, timestamp, nonce, signature);

    const principal = await this.identities.resolve(envelope.subjectId, envelope.tenantId);
    if (!principal || principal.subjectId !== envelope.subjectId ||
        principal.activeTenantId !== envelope.tenantId ||
        !principal.tenantIds.includes(envelope.tenantId)) {
      throw new ForbiddenException("The initiating user no longer has an active membership in this institution.");
    }

    return this.tenantContext.run({
      tenantId: envelope.tenantId,
      subjectId: envelope.subjectId,
      principal
    }, async () => {
      const messages = this.collections.forCollection<AgentMessage>("agent_messages");
      const conversations = this.collections.forCollection<AgentConversation>("agent_conversations");
      const message = await messages.findOne({
        _id: envelope.messageId,
        conversationId: envelope.conversationId,
        ownerId: envelope.subjectId,
        role: "user",
        status: "processing",
        executionId: envelope.executionId,
        leaseOwner: envelope.leaseOwner,
        leaseUntil: { $gt: new Date() }
      });
      if (!message) {
        throw new ForbiddenException("The agent tool request is not bound to the active message execution lease.");
      }
      const conversation = await conversations.findOne({
        _id: envelope.conversationId,
        ownerId: envelope.subjectId,
        status: "active"
      });
      if (!conversation) throw new ForbiddenException("The agent conversation is no longer active.");

      const nonces = this.collections.forCollection<AgentToolRequestNonce>("agent_tool_request_nonces");
      try {
        await nonces.insertOne({
          _id: nonce as string,
          tenantId: envelope.tenantId,
          ownerId: envelope.subjectId,
          messageId: envelope.messageId,
          createdAt: new Date(),
          expiresAt: new Date(Date.now() + 5 * 60_000)
        });
      } catch (error) {
        const code = error && typeof error === "object"
          ? Object.getOwnPropertyDescriptor(error, "code")?.value
          : undefined;
        if (code === 11000) {
          throw new UnauthorizedException("The internal agent-tool request has already been used.");
        }
        throw error;
      }
      return this.tools.execute(envelope.toolId, envelope.input);
    });
  }
}
