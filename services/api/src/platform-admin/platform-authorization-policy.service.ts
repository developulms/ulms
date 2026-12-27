import { BadRequestException, ConflictException, ForbiddenException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import { types as utilTypes } from "node:util";
import { ClientSession } from "mongodb";
import { MongoService } from "../database/mongo.service";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { evaluatePlatformAdminStepUp } from "./platform-admin-step-up";
import { PlatformAuditReadRepository } from "./platform-audit-read.repository";
import { PlatformAuthorizationPolicyRepository } from "./platform-authorization-policy.repository";
import { createAuditEventEnvelope } from "./platform-audit-event-policy";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{1,127}$/;
const ACTOR_IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const ACTION = /^[a-z][a-z0-9]*(?:[._:-][a-z0-9]+)*$/;
const POLICY_KEYS = new Set(["tenantId", "id", "effect", "action", "resourceType", "status", "validFrom", "validUntil"]);

type AuthorizationPolicy = {
  tenantId: string;
  id: string;
  effect: "ALLOW" | "DENY";
  action: string;
  resourceType: string;
  status: "ACTIVE" | "DISABLED";
  validFrom: string;
  validUntil: string;
};

function snapshotPolicyRecord(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value) || utilTypes.isProxy(value)) return undefined;
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return undefined;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== POLICY_KEYS.size) return undefined;
    const snapshot = Object.create(null) as Record<string, unknown>;
    for (const key of keys) {
      if (typeof key !== "string" || !POLICY_KEYS.has(key)) return undefined;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value")) return undefined;
      snapshot[key] = descriptor.value;
    }
    return snapshot;
  } catch { return undefined; }
}

function canonicalUtc(value: unknown): value is string {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) return false;
  try { return new Date(value).toISOString() === value; } catch { return false; }
}

function normalizePolicy(value: unknown, now: Date): AuthorizationPolicy {
  const snapshot = snapshotPolicyRecord(value);
  if (!snapshot) throw new BadRequestException("The authorization policy must be an exact plain data record.");
  const policy = snapshot as unknown as AuthorizationPolicy;
  if (typeof policy.tenantId !== "string" || typeof policy.id !== "string" ||
      typeof policy.effect !== "string" || typeof policy.action !== "string" ||
      typeof policy.resourceType !== "string" || typeof policy.status !== "string" ||
      typeof policy.validFrom !== "string" || typeof policy.validUntil !== "string" ||
      !IDENTIFIER.test(policy.tenantId) || !IDENTIFIER.test(policy.id) ||
      !ACTION.test(policy.action) || policy.action.length > 128 ||
      !ACTION.test(policy.resourceType) || policy.resourceType.length > 128 ||
      !["ALLOW", "DENY"].includes(policy.effect) ||
      !["ACTIVE", "DISABLED"].includes(policy.status) ||
      !canonicalUtc(policy.validFrom) || !canonicalUtc(policy.validUntil) ||
      Date.parse(policy.validUntil) <= Date.parse(policy.validFrom) ||
      Date.parse(policy.validUntil) <= now.getTime()) {
    throw new BadRequestException("The authorization policy fields or validity interval are invalid.");
  }
  return {
    tenantId: policy.tenantId,
    id: policy.id,
    effect: policy.effect,
    action: policy.action,
    resourceType: policy.resourceType,
    status: policy.status,
    validFrom: policy.validFrom,
    validUntil: policy.validUntil
  };
}

function policyDigest(policy: AuthorizationPolicy): string {
  return createHash("sha256").update(JSON.stringify(policy), "utf8").digest("hex");
}

@Injectable()
export class PlatformAuthorizationPolicyService {
  constructor(
    private readonly mongo: MongoService,
    private readonly audit: PlatformAuditReadRepository,
    private readonly policies: PlatformAuthorizationPolicyRepository
  ) {}

  async requestApproval(input: {
    principal: UlmsAuthenticatedPrincipal | undefined;
    requestId?: string;
    policy: unknown;
  }): Promise<{ approvalId: string; status: "PENDING" }> {
    const actorId = this.requireActor(input.principal);
    const now = new Date();
    const policy = normalizePolicy(input.policy, now);
    const payloadHash = policyDigest(policy);
    const approvalId = randomUUID();
    const stepUp = this.stepUp(input.principal, now);
    let authorized = false;
    try {
      await this.mongo.withTransaction(async (session) => {
        authorized = stepUp && await this.audit.hasGrant(actorId, "platform.policy.manage", now, session);
        if (authorized) {
          const expectedVersion = await this.policies.findPolicyVersion(policy.tenantId, policy.id, session);
          await this.policies.insertApproval({
            _id: approvalId,
            approvalId,
            policy,
            payloadHash,
            expectedVersion,
            requestedBy: actorId,
            requestedAt: now,
            expiresAt: new Date(now.getTime() + 15 * 60 * 1000),
            status: "PENDING"
          }, session);
        }
        await this.appendAudit({
          actorId, tenantId: policy.tenantId, outcome: authorized ? "SUCCESS" : "DENIED",
          action: "platform.authorization-policy.approval.request",
          resourceId: policy.id, requestId: input.requestId
        }, now, session);
      });
    } catch (cause) {
      this.rethrowKnown(cause, "Authorization policy approval request or audit evidence is unavailable.");
    }
    if (!authorized) throw new ForbiddenException("Authorization policy management requires an active platform grant and recent MFA step-up.");
    return { approvalId, status: "PENDING" };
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
    let result: { authorized: boolean; changed: boolean } = { authorized: false, changed: false };
    try {
      result = await this.mongo.withTransaction(async (session) => {
        const authorized = stepUp && await this.audit.hasGrant(actorId, "platform.action.approve", now, session);
        if (!authorized) {
          await this.appendAudit({
            actorId, outcome: "DENIED", action: "platform.authorization-policy.approval.decision",
            resourceId: input.approvalId, requestId: input.requestId
          }, now, session);
          return { authorized: false, changed: false };
        }
        const approval = await this.policies.findDecidableApproval(input.approvalId, actorId, now, session);
        if (!approval) {
          await this.appendAudit({
            actorId, outcome: "DENIED", action: "platform.authorization-policy.approval.decision",
            resourceId: input.approvalId, requestId: input.requestId
          }, now, session);
          return { authorized: true, changed: false };
        }
        const changed = await this.policies.recordDecision(input.approvalId, actorId, decision, now, session);
        await this.appendAudit({
          actorId, outcome: changed ? "SUCCESS" : "DENIED",
          action: "platform.authorization-policy.approval.decision",
          resourceId: input.approvalId, requestId: input.requestId
        }, now, session);
        return { authorized: true, changed };
      });
    } catch (cause) {
      this.rethrowKnown(cause, "Authorization policy approval decision or audit evidence is unavailable.");
    }
    if (!result.authorized) throw new ForbiddenException("Independent authorization policy approval is not authorized.");
    if (!result.changed) throw new ConflictException("The approval is missing, expired, already decided, or requested by this administrator.");
    return { approvalId: input.approvalId, status: decision };
  }

  async apply(input: {
    principal: UlmsAuthenticatedPrincipal | undefined;
    requestId?: string;
    approvalId: string;
    policy: unknown;
  }): Promise<{ approvalId: string; status: "APPLIED"; version: number }> {
    const actorId = this.requireActor(input.principal);
    if (!UUID.test(input.approvalId)) throw new BadRequestException("A valid approval reference is required.");
    const now = new Date();
    const policy = normalizePolicy(input.policy, now);
    const payloadHash = policyDigest(policy);
    const stepUp = this.stepUp(input.principal, now);
    let result: { authorized: boolean; version?: number; changed: boolean } = { authorized: false, changed: false };
    try {
      result = await this.mongo.withTransaction(async (session) => {
        const authorized = stepUp && await this.audit.hasGrant(actorId, "platform.policy.manage", now, session);
        if (!authorized) {
          await this.appendAudit({
            actorId, tenantId: policy.tenantId, outcome: "DENIED",
            action: "platform.authorization-policy.apply",
            resourceId: policy.id, requestId: input.requestId
          }, now, session);
          return { authorized: false, changed: false };
        }
        const approval = await this.policies.findExecutableApproval(input.approvalId, now, session);
        if (!approval || typeof approval.decidedBy !== "string" ||
            approval.decidedBy === actorId || approval.requestedBy === approval.decidedBy ||
            approval.payloadHash !== payloadHash) {
          await this.appendAudit({
            actorId, tenantId: policy.tenantId, outcome: "DENIED",
            action: "platform.authorization-policy.apply",
            resourceId: policy.id, requestId: input.requestId
          }, now, session);
          return { authorized: true, changed: false };
        }
        const approvedPolicy = normalizePolicy(approval.policy, now);
        if (policyDigest(approvedPolicy) !== payloadHash) {
          await this.appendAudit({
            actorId, tenantId: policy.tenantId, outcome: "DENIED",
            action: "platform.authorization-policy.apply",
            resourceId: policy.id, requestId: input.requestId
          }, now, session);
          return { authorized: true, changed: false };
        }
        const version = await this.policies.applyPolicy({
          ...policy,
          validFrom: new Date(policy.validFrom),
          validUntil: new Date(policy.validUntil)
        }, approval.expectedVersion, actorId, now, session);
        if (version === null) {
          await this.appendAudit({
            actorId, tenantId: policy.tenantId, outcome: "DENIED",
            action: "platform.authorization-policy.apply",
            resourceId: policy.id, requestId: input.requestId
          }, now, session);
          return { authorized: true, changed: false };
        }
        const marked = await this.policies.markExecuted(input.approvalId, approval.decidedBy, now, session);
        if (!marked) throw new ConflictException("The approved policy change was already consumed or expired.");
        await this.appendAudit({
          actorId, tenantId: policy.tenantId, outcome: "SUCCESS",
          action: "platform.authorization-policy.apply",
          resourceId: policy.id, requestId: input.requestId
        }, now, session);
        return { authorized: true, version, changed: true };
      });
    } catch (cause) {
      this.rethrowKnown(cause, "Authorization policy application or audit evidence is unavailable.");
    }
    if (!result.authorized) throw new ForbiddenException("Authorization policy application requires an active platform grant and recent MFA step-up.");
    if (!result.changed || typeof result.version !== "number") {
      throw new ConflictException("The approval is expired, not independently approved, already consumed, or does not match the exact policy payload.");
    }
    return { approvalId: input.approvalId, status: "APPLIED", version: result.version };
  }

  private requireActor(principal: UlmsAuthenticatedPrincipal | undefined): string {
    const actorId = principal?.subjectId;
    if (typeof actorId !== "string" || !ACTOR_IDENTIFIER.test(actorId)) {
      throw new ForbiddenException("A verified, bounded platform administrator identity is required.");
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
    actorId: string; tenantId?: string; outcome: "SUCCESS" | "DENIED";
    action: string; resourceId: string; requestId?: string;
  }, now: Date, session: ClientSession): Promise<void> {
    const requestId = typeof input.requestId === "string" && input.requestId.length > 0 &&
      input.requestId.length <= 128 && input.requestId === input.requestId.trim()
      ? input.requestId : undefined;
    const event = createAuditEventEnvelope({
      eventId: randomUUID(),
      occurredAt: now.toISOString(),
      actorType: "platform-admin",
      actorId: input.actorId,
      tenantId: input.tenantId ?? null,
      action: input.action,
      outcome: input.outcome,
      resourceType: "authorization-policy",
      resourceId: input.resourceId,
      correlationId: requestId ?? randomUUID(),
      ...(requestId ? { requestId } : {})
    }, now);
    await this.audit.appendAudit({ ...event, occurredAt: now }, session);
  }

  private rethrowKnown(cause: unknown, message: string): never {
    if (cause instanceof BadRequestException || cause instanceof ConflictException ||
        cause instanceof ForbiddenException || cause instanceof ServiceUnavailableException) throw cause;
    throw new ServiceUnavailableException(message);
  }
}
