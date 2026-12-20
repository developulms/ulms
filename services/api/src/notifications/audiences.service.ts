import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { AuthorizationService } from "../authorization/authorization.service";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { AudienceSegment, CreateAudienceSegmentInput } from "./audiences.types";

const ROLE = /^[a-z][a-z0-9._:-]{1,63}$/;
const ALLOWED_ROLES = new Set(["student", "instructor", "faculty", "staff", "administrator", "librarian", "finance", "registrar"]);

interface TenantMembership extends TenantOwnedDocument { status: string; roles: string[]; }

@Injectable()
export class AudiencesService {
  constructor(
    private readonly mongo: MongoService,
    private readonly context: TenantContextService,
    private readonly authorization: AuthorizationService,
    private readonly collections: TenantMongoCollectionFactory,
    private readonly outbox: OutboxWriter
  ) {}

  private get segments() {
    return this.collections.forCollection<AudienceSegment>("tenant_audience_segments");
  }

  private get memberships() {
    return this.collections.forCollection<TenantMembership>("tenant_memberships");
  }

  private assert(action: string, segment?: AudienceSegment) {
    const context = this.context.require();
    this.authorization.assertCurrentAllowed(
      { type: "communications-audience", ...(segment ? { id: segment._id, attributes: { status: segment.status } } : {}), tenantId: context.tenantId },
      action,
      { requiredPermissions: [action] }
    );
    return context;
  }

  private validate(input: CreateAudienceSegmentInput): void {
    if (!input || typeof input !== "object" || Array.isArray(input) ||
      Object.keys(input).some(key => !["name", "description", "roles"].includes(key))) {
      throw new BadRequestException("Audience segment input contains unsupported fields.");
    }
    if (typeof input.name !== "string" || input.name.trim().length < 2 || input.name.trim().length > 100) {
      throw new BadRequestException("Audience segment name must contain 2–100 characters.");
    }
    if (input.description !== undefined && (typeof input.description !== "string" || input.description.trim().length > 500)) {
      throw new BadRequestException("Audience segment description must not exceed 500 characters.");
    }
    if (!Array.isArray(input.roles) || input.roles.length < 1 || input.roles.length > 8 ||
      input.roles.some(role => typeof role !== "string" || !ROLE.test(role) || !ALLOWED_ROLES.has(role)) ||
      new Set(input.roles).size !== input.roles.length) {
      throw new BadRequestException("Select one or more supported, unique audience roles.");
    }
  }

  async create(input: CreateAudienceSegmentInput) {
    this.validate(input);
    const context = this.assert("communications.audience.manage");
    return this.mongo.withTransaction(async session => {
      const now = new Date();
      const segment: AudienceSegment = {
        _id: randomUUID(),
        tenantId: context.tenantId,
        name: input.name.trim(),
        description: (input.description ?? "").trim(),
        roles: [...input.roles].sort(),
        status: "active",
        createdBy: context.subjectId,
        updatedBy: context.subjectId,
        createdAt: now,
        updatedAt: now
      };
      try {
        await this.segments.insertOne(segment, session);
      } catch (error) {
        if ((error as { code?: number }).code === 11000) {
          throw new ConflictException("An audience segment with this name already exists in this tenant.");
        }
        throw error;
      }
      await this.outbox.append({
        eventType: "communications.audience.segment.created",
        schemaVersion: 1,
        aggregateType: "communications-audience-segment",
        aggregateId: segment._id,
        payload: { roles: segment.roles }
      }, session);
      return segment;
    });
  }

  async list() {
    this.assert("communications.audience.read");
    const items = await this.segments.find({ status: "active" }).sort({ name: 1, _id: 1 }).limit(100).toArray();
    return { items, limit: 100 };
  }

  async preview(segmentId: string) {
    if (typeof segmentId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(segmentId)) {
      throw new BadRequestException("A valid audience segment identifier is required.");
    }
    const context = this.assert("communications.audience.preview");
    const segment = await this.segments.findOne({ _id: segmentId, status: "active" });
    if (!segment) throw new NotFoundException("Active audience segment was not found.");
    this.authorization.assertCurrentAllowed(
      { type: "communications-audience", id: segment._id, tenantId: context.tenantId, attributes: { status: segment.status } },
      "communications.audience.preview",
      { requiredPermissions: ["communications.audience.preview"], conditions: [{ path: "resource.attributes.status", operator: "equals", value: "active" }] }
    );
    const count = await this.memberships.countDocuments({
      status: "active",
      roles: { $in: segment.roles }
    });
    return { segmentId: segment._id, roles: segment.roles, estimatedRecipients: count, calculatedAt: new Date().toISOString() };
  }
}
