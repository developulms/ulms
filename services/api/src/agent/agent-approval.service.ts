import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import { AuthorizationService } from "../authorization/authorization.service";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { AgentApproval, AgentConversation } from "./agent.types";
import { AgentToolRegistryService } from "./agent-tool-registry.service";
import { LearningService } from "../learning/learning.service";
import type { CreateLearningAssignmentInput } from "../learning/learning.types";

const CREATE_DRAFT_ASSIGNMENT_TOOL_ID = "learning.assignment.create_draft";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TOOL_ID = /^[a-z][a-z0-9_.-]{1,127}$/;
const BLOCKED_KEYS = new Set(["__proto__", "prototype", "constructor"]);
const SENSITIVE_KEYS = /password|secret|token|authorization|credential|api.?key|private.?key|national.?id|passport|bank.?account|phone|mobile|email|birth.?date|home.?address/i;
const SENSITIVE_VALUE = /(?:[^@\s]+@[^@\s]+\.[^@\s]+)|(?:\+?\d[\d ().-]{8,}\d)/;
const MAX_PAYLOAD_BYTES = 16 * 1024;
const MAX_PAYLOAD_DEPTH = 12;
const MAX_PAYLOAD_NODES = 1000;
const APPROVAL_TTL_MS = 15 * 60 * 1000;

function snapshotPayload(input: unknown): Readonly<Record<string, unknown>> {
  let nodes = 0;
  let bytes = 0;
  const ancestors = new WeakSet<object>();
  const visit = (value: unknown, depth: number): unknown => {
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES || depth > MAX_PAYLOAD_DEPTH) {
      throw new BadRequestException("Approval arguments exceed the supported structural limits.");
    }
    if (value === null || typeof value === "boolean") return value;
    if (typeof value === "string") {
      if (value.length > 4096) throw new BadRequestException("Approval argument strings are too long.");
      if (SENSITIVE_VALUE.test(value)) throw new BadRequestException("Approval arguments must not contain contact or identity data.");
      bytes += Buffer.byteLength(value, "utf8");
      return value;
    }
    if (typeof value === "number") {
      if (!Number.isFinite(value)) throw new BadRequestException("Approval arguments must contain finite numbers.");
      return value;
    }
    if (!value || typeof value !== "object") {
      throw new BadRequestException("Approval arguments must contain JSON-compatible values.");
    }
    if (ancestors.has(value)) throw new BadRequestException("Approval arguments must not contain cycles.");
    ancestors.add(value);
    try {
      if (Array.isArray(value)) {
        if (Object.getPrototypeOf(value) !== Array.prototype ||
            Reflect.ownKeys(value).length !== value.length + 1) {
          throw new BadRequestException("Approval argument arrays must be dense native arrays.");
        }
        const result: unknown[] = [];
        for (let index = 0; index < value.length; index += 1) {
          const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
          if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) {
            throw new BadRequestException("Approval argument arrays must contain data values only.");
          }
          result.push(visit(descriptor.value, depth + 1));
        }
        return Object.freeze(result);
      }
      const prototype = Object.getPrototypeOf(value);
      if (prototype !== Object.prototype && prototype !== null) {
        throw new BadRequestException("Approval arguments must use plain JSON objects.");
      }
      const keys = Reflect.ownKeys(value);
      if (keys.some(key => typeof key !== "string")) {
        throw new BadRequestException("Approval arguments must not contain symbol keys.");
      }
      const result: Record<string, unknown> = {};
      for (const key of keys as string[]) {
        const descriptor = Object.getOwnPropertyDescriptor(value, key);
        if (!key || key.length > 128 || BLOCKED_KEYS.has(key) || key.startsWith("$") || key.includes(".") || SENSITIVE_KEYS.test(key) ||
            !descriptor || descriptor.enumerable !== true || !("value" in descriptor)) {
          throw new BadRequestException("Approval arguments contain a forbidden or unsupported property.");
        }
        bytes += Buffer.byteLength(key, "utf8");
        result[key] = visit(descriptor.value, depth + 1);
      }
      return Object.freeze(result);
    } finally {
      ancestors.delete(value);
    }
  };
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new BadRequestException("Approval arguments must be a JSON object.");
  }
  const result = visit(input, 0) as Readonly<Record<string, unknown>>;
  const serialized = JSON.stringify(result);
  if (bytes > MAX_PAYLOAD_BYTES || Buffer.byteLength(serialized, "utf8") > MAX_PAYLOAD_BYTES) {
    throw new BadRequestException("Approval arguments exceed the 16 KiB limit.");
  }
  return result;
}

function safeSummary(value: unknown): string {
  if (typeof value !== "string") throw new BadRequestException("An approval summary is required.");
  const summary = value.trim();
  if (!summary || summary.length > 300 || /[\u0000-\u001f\u007f]/.test(summary)) {
    throw new BadRequestException("Approval summaries must contain 1–300 safe characters.");
  }
  return summary;
}

function approvalView(value: AgentApproval) {
  return {
    id: value._id,
    conversationId: value.conversationId,
    toolId: value.toolId,
    summary: value.summary,
    requesterId: value.requesterId,
    status: value.status,
    createdAt: value.createdAt.toISOString(),
    expiresAt: value.expiresAt.toISOString(),
    ...(value.decidedBy ? { decidedBy: value.decidedBy } : {}),
    ...(value.decidedAt ? { decidedAt: value.decidedAt.toISOString() } : {}),
    ...(value.decisionReason ? { decisionReason: value.decisionReason } : {}),
    ...(value.executedAt ? { executedAt: value.executedAt.toISOString() } : {}),
    ...(value.executedResourceId ? { executedResourceId: value.executedResourceId } : {}),
    ...(value.toolId === CREATE_DRAFT_ASSIGNMENT_TOOL_ID ? {
      actionPreview: {
        courseOfferingId: typeof value.actionPayload.courseOfferingId === "string" ? value.actionPayload.courseOfferingId : "",
        title: typeof value.actionPayload.title === "string" ? value.actionPayload.title : "",
        instructions: typeof value.actionPayload.instructions === "string" ? value.actionPayload.instructions : ""
      }
    } : {})
  };
}

@Injectable()
export class AgentApprovalService {
  constructor(
    private readonly tenantContext: TenantContextService,
    private readonly collections: TenantMongoCollectionFactory,
    private readonly mongo: MongoService,
    private readonly outbox: OutboxWriter,
    private readonly authorization: AuthorizationService,
    private readonly toolRegistry: AgentToolRegistryService,
    private readonly learning: LearningService
  ) {}

  private get approvals() {
    return this.collections.forCollection<AgentApproval>("agent_approvals");
  }

  private get conversations() {
    return this.collections.forCollection<AgentConversation>("agent_conversations");
  }

  private async expirePending(filter: { _id?: string; requesterId?: string }, now: Date): Promise<void> {
    // Bound each request's maintenance work. Subsequent reads continue draining
    // older expired rows without turning a list endpoint into an unbounded job.
    const expired = await this.approvals.find({
      ...filter,
      status: "PENDING",
      expiresAt: { $lte: now }
    }).limit(100).toArray();

    for (const approval of expired) {
      await this.mongo.withTransaction(async session => {
        const updated = await this.approvals.updateOne(
          {
            _id: approval._id,
            status: "PENDING",
            expiresAt: { $lte: now }
          },
          { $set: { status: "EXPIRED", updatedAt: now } },
          session
        );
        if (updated.matchedCount !== 1) return;
        await this.outbox.append({
          eventType: "agent.approval.expired",
          schemaVersion: 1,
          aggregateType: "agent_approval",
          aggregateId: approval._id,
          payload: {
            approvalId: approval._id,
            conversationId: approval.conversationId,
            requesterId: approval.requesterId,
            toolId: approval.toolId,
            payloadDigest: approval.payloadDigest,
            expiredAt: now.toISOString()
          }
        }, session);
      });
    }
  }

  async request(input: { conversationId: string; toolId: string; summary: string; arguments: unknown }) {
    const context = this.tenantContext.require();
    this.authorization.assertCurrentAllowed(
      { type: "agent-approval", tenantId: context.tenantId },
      "agent.approval.request",
      { requiredPermissions: ["agent.approval.request"] }
    );
    if (typeof input.conversationId !== "string" || !UUID.test(input.conversationId) ||
        typeof input.toolId !== "string" || !TOOL_ID.test(input.toolId)) {
      throw new BadRequestException("A valid conversation and registered tool identifier are required.");
    }
    if (!this.toolRegistry.isApprovalRequired(input.toolId)) {
      throw new BadRequestException("The requested tool is not registered as an approval-required side-effecting action.");
    }
    const summary = safeSummary(input.summary);
    const actionPayload = snapshotPayload(input.arguments);
    const serializedPayload = JSON.stringify(actionPayload);
    const payloadDigest = createHash("sha256").update(serializedPayload, "utf8").digest("hex");
    const conversation = await this.conversations.findOne({
      _id: input.conversationId,
      ownerId: context.subjectId,
      status: "active"
    });
    if (!conversation) throw new NotFoundException("The agent conversation is unavailable.");
    const now = new Date();
    const approval: AgentApproval = {
      _id: randomUUID(),
      tenantId: context.tenantId,
      conversationId: input.conversationId,
      requesterId: context.subjectId,
      toolId: input.toolId,
      summary,
      payloadDigest,
      actionPayload,
      status: "PENDING",
      createdAt: now,
      updatedAt: now,
      expiresAt: new Date(now.getTime() + APPROVAL_TTL_MS)
    };
    await this.mongo.withTransaction(async session => {
      await this.approvals.insertOne(approval, session);
      await this.outbox.append({
        eventType: "agent.approval.requested",
        schemaVersion: 1,
        aggregateType: "agent_approval",
        aggregateId: approval._id,
        payload: {
          approvalId: approval._id,
          conversationId: approval.conversationId,
          requesterId: approval.requesterId,
          toolId: approval.toolId,
          payloadDigest,
          expiresAt: approval.expiresAt.toISOString()
        }
      }, session);
    });
    return approvalView(approval);
  }

  async listPending(limit = 50) {
    const context = this.tenantContext.require();
    this.authorization.assertCurrentAllowed(
      { type: "agent-approval", tenantId: context.tenantId },
      "agent.approval.review",
      { requiredPermissions: ["agent.approval.review"] }
    );
    const boundedLimit = Number.isInteger(limit) && limit >= 1 ? Math.min(limit, 100) : 50;
    const now = new Date();
    await this.expirePending({}, now);
    const rows = await this.approvals.find({
      status: "PENDING",
      expiresAt: { $gt: now },
      requesterId: { $ne: context.subjectId }
    }).sort({ createdAt: 1, _id: 1 }).limit(boundedLimit).toArray();
    return rows.map(approvalView);
  }

  async listRequested(limit = 50) {
    const context = this.tenantContext.require();
    this.authorization.assertCurrentAllowed(
      { type: "agent-approval", tenantId: context.tenantId },
      "agent.approval.request",
      { requiredPermissions: ["agent.approval.request"] }
    );
    const boundedLimit = Number.isInteger(limit) && limit >= 1 ? Math.min(limit, 100) : 50;
    const now = new Date();
    await this.expirePending({ requesterId: context.subjectId }, now);
    const rows = await this.approvals.find({ requesterId: context.subjectId })
      .sort({ createdAt: -1, _id: -1 }).limit(boundedLimit).toArray();
    return rows.map(approvalView);
  }

  async execute(approvalId: string) {
    const context = this.tenantContext.require();
    this.authorization.assertCurrentAllowed(
      { type: "agent-approval", tenantId: context.tenantId },
      "agent.approval.request",
      { requiredPermissions: ["agent.approval.request"] }
    );
    this.authorization.assertCurrentAllowed(
      { type: "agent-approval", tenantId: context.tenantId },
      "learning.assignment.manage",
      { requiredPermissions: ["learning.assignment.manage"], requireMfa: true }
    );
    if (typeof approvalId !== "string" || !UUID.test(approvalId)) {
      throw new BadRequestException("A valid approval identifier is required.");
    }
    const now = new Date();
    let executed: AgentApproval | null = null;
    let action: unknown;
    await this.mongo.withTransaction(async session => {
      const existing = await this.approvals.findOne({
        _id: approvalId,
        requesterId: context.subjectId,
        status: "APPROVED",
        expiresAt: { $gt: now }
      }, session);
      if (!existing || !existing.decidedBy || existing.decidedBy === existing.requesterId) {
        throw new ConflictException("The independently approved action is unavailable, expired, or already executed.");
      }
      if (existing.toolId !== CREATE_DRAFT_ASSIGNMENT_TOOL_ID) {
        throw new ForbiddenException("This approved action has no enabled execution handler.");
      }
      const serialized = JSON.stringify(existing.actionPayload);
      const digest = createHash("sha256").update(serialized, "utf8").digest("hex");
      if (digest !== existing.payloadDigest) {
        throw new ConflictException("The approved action payload failed integrity verification.");
      }
      // The assignment write, one-time approval transition and outbox events
      // share one replica-set transaction. A failed write cannot burn approval.
      action = await this.learning.createAssignmentWithinTransaction(
        existing.actionPayload as unknown as CreateLearningAssignmentInput,
        session
      );
      const resourceId = (action as { _id?: unknown })?._id;
      if (typeof resourceId !== "string" || !resourceId) {
        throw new ConflictException("The approved action did not return a valid institutional resource identifier.");
      }
      const result = await this.approvals.updateOne(
        { _id: approvalId, requesterId: context.subjectId, status: "APPROVED", expiresAt: { $gt: now }, payloadDigest: digest },
        { $set: { status: "EXECUTED", executedAt: now, executedResourceId: resourceId, updatedAt: now } },
        session
      );
      if (result.matchedCount !== 1) throw new ConflictException("The approval changed concurrently; no action was committed.");
      executed = { ...existing, status: "EXECUTED", executedAt: now, executedResourceId: resourceId, updatedAt: now };
      await this.outbox.append({
        eventType: "agent.approval.executed",
        schemaVersion: 1,
        aggregateType: "agent_approval",
        aggregateId: approvalId,
        payload: {
          approvalId,
          conversationId: existing.conversationId,
          requesterId: existing.requesterId,
          reviewerId: existing.decidedBy,
          toolId: existing.toolId,
          payloadDigest: digest,
          resourceId
        }
      }, session);
    });
    if (!executed) throw new ConflictException("The approved action could not be committed.");
    return { ...approvalView(executed), action };
  }

  async decide(approvalId: string, decision: "APPROVED" | "REJECTED", reason?: string) {
    const context = this.tenantContext.require();
    this.authorization.assertCurrentAllowed(
      { type: "agent-approval", tenantId: context.tenantId },
      "agent.approval.review",
      { requiredPermissions: ["agent.approval.review"], requireMfa: true }
    );
    if (typeof approvalId !== "string" || !UUID.test(approvalId)) {
      throw new BadRequestException("A valid approval identifier is required.");
    }
    if (decision !== "APPROVED" && decision !== "REJECTED") {
      throw new BadRequestException("Approval decision must be APPROVED or REJECTED.");
    }
    const normalizedReason = reason === undefined ? undefined : safeSummary(reason);
    const now = new Date();
    // A reviewer may act on a stale queue item without reopening the queue.
    // Finalize that exact expired request before returning the conflict so its
    // terminal state and lifecycle event are not dependent on a list request.
    await this.expirePending({ _id: approvalId }, now);
    let updated: AgentApproval | null = null;
    await this.mongo.withTransaction(async session => {
      const existing = await this.approvals.findOne({
        _id: approvalId,
        status: "PENDING",
        expiresAt: { $gt: now }
      }, session);
      if (!existing) throw new ConflictException("The approval is no longer pending or has expired.");
      if (existing.requesterId === context.subjectId) {
        throw new ForbiddenException("An approval requester cannot approve or reject their own action.");
      }
      const result = await this.approvals.updateOne(
        {
          _id: approvalId,
          status: "PENDING",
          expiresAt: { $gt: now },
          requesterId: { $ne: context.subjectId }
        },
        {
          $set: {
            status: decision,
            decidedBy: context.subjectId,
            decidedAt: now,
            updatedAt: now,
            ...(normalizedReason ? { decisionReason: normalizedReason } : {})
          }
        },
        session
      );
      if (result.matchedCount !== 1) throw new ConflictException("The approval was decided concurrently.");
      updated = { ...existing, status: decision, decidedBy: context.subjectId, decidedAt: now, updatedAt: now,
        ...(normalizedReason ? { decisionReason: normalizedReason } : {}) };
      await this.outbox.append({
        eventType: decision === "APPROVED" ? "agent.approval.approved" : "agent.approval.rejected",
        schemaVersion: 1,
        aggregateType: "agent_approval",
        aggregateId: approvalId,
        payload: {
          approvalId,
          conversationId: existing.conversationId,
          requesterId: existing.requesterId,
          reviewerId: context.subjectId,
          toolId: existing.toolId,
          payloadDigest: existing.payloadDigest,
          decision
        }
      }, session);
    });
    if (!updated) throw new ConflictException("The approval decision could not be committed.");
    return approvalView(updated);
  }
}
