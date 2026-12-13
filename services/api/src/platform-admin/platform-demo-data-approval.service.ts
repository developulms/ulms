import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import { ClientSession, Document } from "mongodb";
import { MongoService } from "../database/mongo.service";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { evaluatePlatformAdminStepUp } from "./platform-admin-step-up";
import { PlatformAuditReadRepository } from "./platform-audit-read.repository";
import { PlatformDemoDataApprovalRepository } from "./platform-demo-data-approval.repository";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ACTIONS = new Set(["create", "enable", "disable", "hide", "unhide", "remove"]);
const ENTITIES = new Set(["institution", "student", "course", "enrolment"]);
const SENSITIVE_KEYS = /password|secret|token|ssn|social.?security|national.?id|passport|phone|mobile|birth.?date|date.?of.?birth|home.?address|bank.?account/i;
const ALLOWED_ATTRIBUTE_KEYS = new Set(["studentNumber", "email", "courseCode", "institutionCode", "programmeCode", "faculty", "department", "campus", "campusCount", "academicYear", "semester", "term", "level", "studyLevel", "credits", "grade", "score", "status", "enrolmentStatus", "enrolmentReference", "deliveryMode"]);
const SAFE_SYNTHETIC_LABEL = /\b(example|demo|synthetic|test)\b/i;
const PHONE_LIKE_VALUE = /(?:\+?\d[\d ().-]{7,}\d)/;

type DemoRecord = {
  fixtureId: string;
  entityType: "institution" | "student" | "course" | "enrolment";
  demoOnly: true;
  displayName: string;
  attributes: Record<string, string | number | boolean>;
};
type DemoDataset = {
  datasetId: string;
  name: string;
  description: string;
  environment: "TEST" | "SANDBOX";
  records: DemoRecord[];
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function validateDataset(value: unknown): DemoDataset {
  if (!isPlainObject(value) || typeof value.datasetId !== "string" || !UUID.test(value.datasetId) ||
      typeof value.name !== "string" || value.name.trim().length < 1 || value.name.length > 120 ||
      typeof value.description !== "string" || value.description.length > 500 ||
      !["TEST", "SANDBOX"].includes(String(value.environment)) ||
      !Array.isArray(value.records) || value.records.length < 1 || value.records.length > 500) {
    throw new BadRequestException("The demo dataset manifest is invalid or exceeds the supported bounds.");
  }
  const fixtureIds = new Set<string>();
  const records = value.records.map((record): DemoRecord => {
    if (!isPlainObject(record) || typeof record.fixtureId !== "string" ||
        !/^demo-[a-z0-9-]{2,59}$/.test(record.fixtureId) || fixtureIds.has(record.fixtureId) ||
        typeof record.entityType !== "string" || !ENTITIES.has(record.entityType) ||
        record.demoOnly !== true || typeof record.displayName !== "string" ||
        !SAFE_SYNTHETIC_LABEL.test(record.displayName.trim()) || record.displayName.length > 160 ||
        !isPlainObject(record.attributes) || Object.keys(record.attributes).length > 100) {
      throw new BadRequestException("A demo fixture record is invalid or not explicitly synthetic.");
    }
    fixtureIds.add(record.fixtureId);
    const attributes: Record<string, string | number | boolean> = {};
    for (const [key, attribute] of Object.entries(record.attributes)) {
      const reservedEmail = typeof attribute === "string" &&
        (key.toLowerCase().includes("email") || attribute.includes("@")) &&
        /^[^@\s]+@example\.invalid$/i.test(attribute);
      if (!key || !ALLOWED_ATTRIBUTE_KEYS.has(key) || SENSITIVE_KEYS.test(key) ||
          (typeof attribute === "string" && PHONE_LIKE_VALUE.test(attribute)) ||
          !(typeof attribute === "boolean" ||
            (typeof attribute === "string" && attribute.length <= 1000 &&
              (!key.toLowerCase().includes("email") && !attribute.includes("@") || reservedEmail)) ||
            (typeof attribute === "number" && Number.isFinite(attribute)))) {
        throw new BadRequestException("Demo fixture attributes must be bounded scalar synthetic values without sensitive fields.");
      }
      attributes[key] = attribute;
    }
    return {
      fixtureId: record.fixtureId,
      entityType: record.entityType as DemoRecord["entityType"],
      demoOnly: true,
      displayName: record.displayName,
      attributes
    };
  });
  return {
    datasetId: value.datasetId,
    name: value.name,
    description: value.description,
    environment: value.environment as DemoDataset["environment"],
    records
  };
}

@Injectable()
export class PlatformDemoDataApprovalService {
  constructor(
    private readonly mongo: MongoService,
    private readonly audit: PlatformAuditReadRepository,
    private readonly approvals: PlatformDemoDataApprovalRepository
  ) {}

  async listPending(input: {
    principal: UlmsAuthenticatedPrincipal | undefined;
    requestId?: string;
  }): Promise<Array<{
    approvalId: string; action: string; datasetId: string;
    requestedBy: string; requestedAt: Date; expiresAt: Date;
  }>> {
    const actorId = this.requireActor(input.principal);
    const now = new Date();
    const stepUp = this.stepUp(input.principal, now);
    let result: { authorized: boolean; items: Array<{
      approvalId: string; action: string; datasetId: string;
      requestedBy: string; requestedAt: Date; expiresAt: Date;
    }> } = { authorized: false, items: [] };
    try {
      result = await this.mongo.withTransaction(async (session) => {
        const authorized = stepUp && await this.audit.hasGrant(actorId, "platform.action.approve", now, session);
        const items = authorized ? await this.approvals.listPending(now, actorId, session) : [];
        await this.appendAudit({
          actorId, outcome: authorized ? "SUCCESS" : "DENIED",
          operation: "platform.demo_data.approval.queue.read",
          resourceId: "pending-approval-queue", requestId: input.requestId
        }, now, session);
        return { authorized, items: items as unknown as typeof result.items };
      });
    } catch (cause) {
      if (cause instanceof ForbiddenException || cause instanceof ServiceUnavailableException) throw cause;
      throw new ServiceUnavailableException("Demo-data approval queue or audit evidence is unavailable.");
    }
    if (!result.authorized) throw new ForbiddenException("Demo-data approval queue access is not authorized.");
    return result.items;
  }

  async request(input: {
    principal: UlmsAuthenticatedPrincipal | undefined;
    requestId?: string;
    action: unknown;
    datasetId: unknown;
    dataset?: unknown;
  }): Promise<{ approvalId: string; status: "PENDING" }> {
    const actorId = this.requireActor(input.principal);
    if (typeof input.action !== "string" || !ACTIONS.has(input.action) ||
        typeof input.datasetId !== "string" || !UUID.test(input.datasetId)) {
      throw new BadRequestException("A supported operation and valid dataset UUID are required.");
    }
    const action = input.action;
    let dataset: DemoDataset | undefined;
    if (action === "create") {
      dataset = validateDataset(input.dataset);
      if (dataset.datasetId !== input.datasetId) {
        throw new BadRequestException("The requested dataset ID must match the validated manifest.");
      }
    } else if (input.dataset !== undefined) {
      throw new BadRequestException("A dataset manifest is accepted only for create approvals.");
    }

    const now = new Date();
    const stepUp = this.stepUp(input.principal, now);
    let approvalId: string | undefined;
    try {
      await this.mongo.withTransaction(async (session) => {
        const allowed = stepUp && await this.audit.hasGrant(actorId, "platform.demo_data.manage", now, session);
        if (!allowed) {
          await this.appendAudit({
            actorId, outcome: "DENIED", operation: "platform.demo_data.approval.request",
            resourceId: input.datasetId as string, requestId: input.requestId
          }, now, session);
          return;
        }
        const existing = await this.approvals.findDatasetState(input.datasetId as string, session);
        if (action === "create" ? existing !== null :
            !existing || (action === "enable" && existing.enabled !== false) ||
            (action === "disable" && existing.enabled !== true) ||
            (action === "hide" && existing.hidden !== false) ||
            (action === "unhide" && existing.hidden !== true) ||
            (action === "remove" && (existing.enabled !== false || existing.hidden !== true))) {
          throw new ConflictException("The requested demo-data state transition is not currently valid.");
        }
        approvalId = randomUUID();
        const approval = {
          approvalId,
          action,
          datasetId: input.datasetId,
          ...(dataset ? { dataset } : {}),
          status: "PENDING",
          requestedBy: actorId,
          requestedAt: now,
          expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000)
        };
        await this.approvals.insertApproval(approval, session);
        await this.appendAudit({
          actorId, outcome: "SUCCESS", operation: "platform.demo_data.approval.request",
          resourceId: approvalId, requestId: input.requestId
        }, now, session);
      });
    } catch (cause) {
      if (cause instanceof BadRequestException || cause instanceof ConflictException ||
          cause instanceof ForbiddenException || cause instanceof ServiceUnavailableException) throw cause;
      throw new ServiceUnavailableException("Demo-data approval request or audit evidence is unavailable.");
    }
    if (!approvalId) throw new ForbiddenException("Demo-data approval request is not authorized.");
    return { approvalId, status: "PENDING" };
  }

  async getOwnStatus(input: {
    principal: UlmsAuthenticatedPrincipal | undefined;
    requestId?: string;
    approvalId: string;
  }): Promise<{
    approvalId: string; action: string; datasetId: string; status: string;
    requestedAt: Date; expiresAt: Date; decidedAt?: Date; decidedBy?: string; decision?: string;
  }> {
    const actorId = this.requireActor(input.principal);
    if (!UUID.test(input.approvalId)) throw new BadRequestException("A valid approval reference is required.");
    const now = new Date();
    const stepUp = this.stepUp(input.principal, now);
    let result: { authorized: boolean; item: {
      approvalId: string; action: string; datasetId: string; status: string;
      requestedAt: Date; expiresAt: Date; decidedAt?: Date; decidedBy?: string; decision?: string;
    } | null } = { authorized: false, item: null };
    try {
      result = await this.mongo.withTransaction(async (session) => {
        const authorized = stepUp && await this.audit.hasGrant(actorId, "platform.demo_data.manage", now, session);
        const item = authorized ? await this.approvals.findOwnApproval(input.approvalId, actorId, session) : null;
        let current = item;
        if (item && item.status === "PENDING" && item.expiresAt instanceof Date && item.expiresAt <= now) {
          await this.approvals.expireOwnApproval(input.approvalId, actorId, now, session);
          current = { ...item, status: "EXPIRED" };
        }
        await this.appendAudit({
          actorId, outcome: authorized && item ? "SUCCESS" : "DENIED",
          operation: "platform.demo_data.approval.status.read",
          resourceId: input.approvalId, requestId: input.requestId
        }, now, session);
        return { authorized, item: current as typeof result.item };
      });
    } catch (cause) {
      if (cause instanceof ForbiddenException || cause instanceof ServiceUnavailableException) throw cause;
      throw new ServiceUnavailableException("Demo-data approval status or audit evidence is unavailable.");
    }
    if (!result.authorized) throw new ForbiddenException("Demo-data approval status access is not authorized.");
    if (!result.item) throw new NotFoundException("The requested approval was not found.");
    return result.item;
  }

  async decide(input: {
    principal: UlmsAuthenticatedPrincipal | undefined;
    requestId?: string;
    approvalId: string;
    decision: unknown;
  }): Promise<{ approvalId: string; status: "APPROVED" | "REJECTED" }> {
    const actorId = this.requireActor(input.principal);
    if (!UUID.test(input.approvalId) || !["APPROVED", "REJECTED"].includes(String(input.decision))) {
      throw new BadRequestException("A valid approval reference and APPROVED or REJECTED decision are required.");
    }
    const decision = input.decision as "APPROVED" | "REJECTED";
    const now = new Date();
    const stepUp = this.stepUp(input.principal, now);
    let outcome: { authorized: boolean; changed: boolean } = { authorized: false, changed: false };
    try {
      outcome = await this.mongo.withTransaction(async (session) => {
        const allowed = stepUp && await this.audit.hasGrant(actorId, "platform.action.approve", now, session);
        if (!allowed) {
          await this.appendAudit({
            actorId, outcome: "DENIED", operation: "platform.demo_data.approval.decision",
            resourceId: input.approvalId, requestId: input.requestId
          }, now, session);
          return { authorized: false, changed: false };
        }
        const approval = await this.approvals.findDecidableApproval(input.approvalId, actorId, now, session);
        if (!approval) {
          await this.appendAudit({
            actorId, outcome: "DENIED", operation: "platform.demo_data.approval.decision",
            resourceId: input.approvalId, requestId: input.requestId
          }, now, session);
          return { authorized: true, changed: false };
        }
        const updated = await this.approvals.recordDecision(input.approvalId, actorId, decision, now, session);
        if (!updated) {
          await this.appendAudit({
            actorId, outcome: "DENIED", operation: "platform.demo_data.approval.decision",
            resourceId: input.approvalId, requestId: input.requestId
          }, now, session);
          return { authorized: true, changed: false };
        }
        await this.appendAudit({
          actorId, outcome: "SUCCESS", operation: "platform.demo_data.approval.decision",
          resourceId: input.approvalId, requestId: input.requestId
        }, now, session);
        return { authorized: true, changed: true };
      });
    } catch (cause) {
      if (cause instanceof BadRequestException || cause instanceof ConflictException ||
          cause instanceof ForbiddenException || cause instanceof ServiceUnavailableException) throw cause;
      throw new ServiceUnavailableException("Demo-data approval decision or audit evidence is unavailable.");
    }
    if (!outcome.authorized) throw new ForbiddenException("Demo-data approval decision is not authorized.");
    if (!outcome.changed) throw new ConflictException("Approval is expired, already decided, missing, or requested by this administrator.");
    return { approvalId: input.approvalId, status: decision };
  }

  async execute(input: {
    principal: UlmsAuthenticatedPrincipal | undefined;
    requestId?: string;
    approvalId: string;
  }): Promise<{ approvalId: string; action: string; datasetId: string; status: "EXECUTED" }> {
    const actorId = this.requireActor(input.principal);
    if (!UUID.test(input.approvalId)) throw new BadRequestException("A valid approval reference is required.");
    const now = new Date();
    const stepUp = this.stepUp(input.principal, now);
    let outcome: { authorized: boolean; executed: boolean; action?: string; datasetId?: string } = { authorized: false, executed: false };
    try {
      outcome = await this.mongo.withTransaction(async (session) => {
        const allowed = stepUp && await this.audit.hasGrant(actorId, "platform.demo_data.manage", now, session);
        if (!allowed) {
          await this.appendAudit({ actorId, outcome: "DENIED", operation: "platform.demo_data.approval.execute", resourceId: input.approvalId, requestId: input.requestId }, now, session);
          return { authorized: false, executed: false };
        }
        const approval = await this.approvals.findApprovedOwnApproval(input.approvalId, actorId, now, session);
        if (!approval || typeof approval.decidedBy !== "string" || approval.decidedBy === actorId || approval.decision !== "APPROVED" ||
            typeof approval.action !== "string" || !ACTIONS.has(approval.action) ||
            typeof approval.datasetId !== "string" || !UUID.test(approval.datasetId)) {
          await this.appendAudit({ actorId, outcome: "DENIED", operation: "platform.demo_data.approval.execute", resourceId: input.approvalId, requestId: input.requestId }, now, session);
          return { authorized: true, executed: false };
        }
        const action = approval.action;
        const datasetId = approval.datasetId;
        if (action === "create") {
          let dataset: DemoDataset;
          try { dataset = validateDataset(approval.dataset); }
          catch { throw new ServiceUnavailableException("The approved synthetic dataset manifest failed integrity validation."); }
          if (dataset.datasetId !== datasetId) throw new ServiceUnavailableException("The approved dataset identifier does not match its manifest.");
          const existing = await this.approvals.findDatasetState(datasetId, session);
          if (existing) {
            await this.appendAudit({ actorId, outcome: "DENIED", operation: "platform.demo_data.approval.execute", resourceId: input.approvalId, requestId: input.requestId }, now, session);
            return { authorized: true, executed: false };
          }
          await this.approvals.insertDataset({
            ...dataset, enabled: false, hidden: true, createdAt: now, updatedAt: now, createdBy: actorId, updatedBy: actorId
          }, session);
        } else if (action === "remove") {
          const removed = await this.approvals.removeDataset(datasetId, session);
          if (!removed) {
            await this.appendAudit({ actorId, outcome: "DENIED", operation: "platform.demo_data.approval.execute", resourceId: input.approvalId, requestId: input.requestId }, now, session);
            return { authorized: true, executed: false };
          }
        } else {
          const changed = await this.approvals.transitionDataset(datasetId, action as "enable" | "disable" | "hide" | "unhide", actorId, now, session);
          if (!changed) {
            await this.appendAudit({ actorId, outcome: "DENIED", operation: "platform.demo_data.approval.execute", resourceId: input.approvalId, requestId: input.requestId }, now, session);
            return { authorized: true, executed: false };
          }
        }
        const marked = await this.approvals.markExecuted(input.approvalId, actorId, now, session);
        if (!marked) throw new ConflictException("The approved operation was already executed, expired or changed concurrently.");
        await this.appendAudit({ actorId, outcome: "SUCCESS", operation: "platform.demo_data.approval.execute", resourceId: input.approvalId, requestId: input.requestId }, now, session);
        return { authorized: true, executed: true, action, datasetId };
      });
    } catch (cause) {
      if (cause instanceof BadRequestException || cause instanceof ConflictException || cause instanceof ForbiddenException || cause instanceof ServiceUnavailableException) throw cause;
      if (cause && typeof cause === "object" && "code" in cause && (cause as { code?: unknown }).code === 11000) {
        throw new ConflictException("The approved dataset already exists or its identifier is already in use.");
      }
      throw new ServiceUnavailableException("Demo-data execution or audit evidence is unavailable.");
    }
    if (!outcome.authorized) throw new ForbiddenException("Demo-data execution is not authorized.");
    if (!outcome.executed || !outcome.action || !outcome.datasetId) throw new ConflictException("The approval is missing, expired, not approved by a different administrator, already executed, or its dataset state no longer permits this operation.");
    return { approvalId: input.approvalId, action: outcome.action, datasetId: outcome.datasetId, status: "EXECUTED" };
  }

  private requireActor(principal: UlmsAuthenticatedPrincipal | undefined): string {
    const actorId = principal?.subjectId;
    if (typeof actorId !== "string" || !actorId.trim() || actorId.length > 256) {
      throw new ForbiddenException("A verified platform administrator identity is required.");
    }
    return actorId;
  }

  private stepUp(principal: UlmsAuthenticatedPrincipal | undefined, now: Date): boolean {
    return evaluatePlatformAdminStepUp({
      principal,
      requiredAcr: process.env.OIDC_PLATFORM_ADMIN_ACR,
      maxAgeSeconds: Number(process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS ?? 300),
      now
    }).allowed;
  }

  private async appendAudit(input: {
    actorId: string; outcome: "SUCCESS" | "DENIED"; operation: string;
    resourceId: string; requestId?: string;
  }, now: Date, session: ClientSession): Promise<void> {
    const requestId = typeof input.requestId === "string" &&
      input.requestId.length > 0 && input.requestId.length <= 128 &&
      input.requestId === input.requestId.trim() ? input.requestId : undefined;
    const payload: Document = {
      _id: randomUUID(),
      schemaVersion: 1,
      eventId: randomUUID(),
      occurredAt: now,
      actorType: "platform-admin",
      action: "platform.admin_action",
      outcome: input.outcome,
      actorId: input.actorId,
      resourceType: "platform_demo_data_approval",
      resourceId: input.resourceId,
      correlationId: requestId ?? randomUUID(),
      ...(requestId ? { requestId } : {}),
      operation: input.operation,
      targetType: "platform",
      targetId: input.resourceId
    };
    const canonical = JSON.stringify({ ...payload, occurredAt: now.toISOString() });
    const integrityHash = createHash("sha256").update(canonical, "utf8").digest("hex");
    await this.audit.appendAudit({ ...payload, integrityHash }, session);
  }
}
