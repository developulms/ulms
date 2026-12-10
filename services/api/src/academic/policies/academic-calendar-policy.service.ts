import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { AuthorizationService } from "../../authorization/authorization.service";
import { MongoService } from "../../database/mongo.service";
import { OutboxWriter } from "../../events/outbox-writer";
import { TenantContextService } from "../../tenancy/tenant-context.service";
import { TenantMongoCollection } from "../../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../../tenancy/tenant-mongo-collection.factory";
import { AcademicCalendarPolicyDocument } from "./calendar-policy.types";
import { validateCreateAcademicCalendarPolicy } from "./calendar-policy.input";

@Injectable()
export class AcademicCalendarPolicyService {
  constructor(
    private readonly mongo: MongoService,
    private readonly tenantContext: TenantContextService,
    private readonly authorization: AuthorizationService,
    private readonly outbox: OutboxWriter,
    private readonly collections: TenantMongoCollectionFactory
  ) {}

  private get policies(): TenantMongoCollection<AcademicCalendarPolicyDocument> {
    return this.collections.forCollection<AcademicCalendarPolicyDocument>("academic_calendar_policies");
  }

  async createDraft(input: unknown): Promise<AcademicCalendarPolicyDocument> {
    const normalized = validateCreateAcademicCalendarPolicy(input);
    const context = this.tenantContext.require();
    this.authorization.assertCurrentAllowed(
      { type: "academic-calendar-policy", tenantId: context.tenantId },
      "academic.calendar.policy.create",
      { requiredPermissions: ["academic.calendar.policy.create"] }
    );
    try {
      return await this.mongo.withTransaction(async (session) => {
        // The unique tenant/code/version index is the final concurrency guard.
        // A competing creator that chooses the same next version is rejected,
        // never silently assigned a duplicate version.
        const latest = await this.policies.find({ policyCode: normalized.policyCode }, session)
          .sort({ version: -1 }).limit(1).toArray();
        const version = (latest[0]?.version ?? 0) + 1;
        const now = new Date();
        const policy: AcademicCalendarPolicyDocument = {
          _id: randomUUID(),
          tenantId: context.tenantId,
          ...normalized,
          version,
          status: "draft",
          createdBy: context.subjectId,
          createdAt: now
        };
        await this.policies.insertOne(policy, session);
        await this.outbox.append({
          eventType: "academic.calendar.policy.draft-created",
          schemaVersion: 1,
          aggregateType: "academic-calendar-policy",
          aggregateId: policy._id,
          payload: { policyId: policy._id, policyCode: policy.policyCode, version: policy.version }
        }, session);
        return policy;
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) throw new ConflictException("The policy version changed concurrently; reload and create a new draft.");
      throw error;
    }
  }

  async getById(policyId: string): Promise<AcademicCalendarPolicyDocument> {
    const context = this.tenantContext.require();
    this.authorization.assertCurrentAllowed(
      { type: "academic-calendar-policy", id: policyId, tenantId: context.tenantId },
      "academic.calendar.policy.read",
      { requiredPermissions: ["academic.calendar.policy.read"] }
    );
    const policy = await this.policies.findOne({ _id: policyId });
    if (!policy) throw new NotFoundException("Academic calendar policy was not found.");
    return policy;
  }

  async list(policyCode?: string, status?: "draft" | "published" | "retired", limit = 25): Promise<AcademicCalendarPolicyDocument[]> {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new BadRequestException("Policy list limit must be between 1 and 100.");
    if (policyCode !== undefined && !/^[A-Z0-9_-]{2,32}$/.test(policyCode)) throw new BadRequestException("policyCode is invalid.");
    if (status !== undefined && !["draft", "published", "retired"].includes(status)) throw new BadRequestException("Policy status is invalid.");
    const context = this.tenantContext.require();
    this.authorization.assertCurrentAllowed(
      { type: "academic-calendar-policy", tenantId: context.tenantId },
      "academic.calendar.policy.list",
      { requiredPermissions: ["academic.calendar.policy.read"] }
    );
    return this.policies.find({ ...(policyCode ? { policyCode } : {}), ...(status ? { status } : {}) })
      .sort({ policyCode: 1, version: -1 }).limit(limit).toArray();
  }
}
