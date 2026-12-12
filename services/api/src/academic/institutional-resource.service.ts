import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { Filter } from "mongodb";
import { AuthorizationService } from "../authorization/authorization.service";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollection, TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { AcademicCourseOfferingDocument } from "./course-offering.types";

export const INSTITUTIONAL_RESOURCE_TYPES = [
  "student", "enrollment", "staff", "course_offering",
  "academic_program", "organization", "department", "faculty"
] as const;
export type InstitutionalResourceType = typeof INSTITUTIONAL_RESOURCE_TYPES[number];
export type InstitutionalResourceStatus = "active" | "archived";

export interface InstitutionalResourceDocument extends TenantOwnedDocument {
  _id: string;
  tenantId: string;
  resourceType: InstitutionalResourceType;
  resourceId: string;
  displayName: string;
  parentResourceType?: InstitutionalResourceType;
  parentResourceId?: string;
  studentResourceId?: string;
  status: InstitutionalResourceStatus;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateInstitutionalResourceInput {
  resourceType: InstitutionalResourceType;
  resourceId: string;
  displayName: string;
  parentResourceType?: InstitutionalResourceType;
  parentResourceId?: string;
  studentResourceId?: string;
}

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const PARENT_TYPES: Readonly<Record<InstitutionalResourceType, readonly InstitutionalResourceType[]>> = {
  student: ["academic_program", "organization", "faculty"],
  enrollment: ["course_offering"],
  staff: ["faculty", "department", "organization"],
  course_offering: ["academic_program", "department"],
  academic_program: ["faculty", "organization"],
  organization: ["organization"],
  department: ["organization", "faculty"],
  faculty: ["organization"]
};

@Injectable()
export class InstitutionalResourceService {
  constructor(
    private readonly mongo: MongoService,
    private readonly tenantContext: TenantContextService,
    private readonly authorization: AuthorizationService,
    private readonly outbox: OutboxWriter,
    private readonly collections: TenantMongoCollectionFactory
  ) {}

  private get resources(): TenantMongoCollection<InstitutionalResourceDocument> {
    return this.collections.forCollection<InstitutionalResourceDocument>("tenant_resource_registry");
  }

  private get offerings(): TenantMongoCollection<AcademicCourseOfferingDocument> {
    return this.collections.forCollection<AcademicCourseOfferingDocument>("academic_course_offerings");
  }

  private assertIdentifier(value: unknown, label: string): asserts value is string {
    if (typeof value !== "string" || !IDENTIFIER.test(value)) {
      throw new BadRequestException(`A valid ${label} is required.`);
    }
  }

  private assertType(value: unknown): asserts value is InstitutionalResourceType {
    if (typeof value !== "string" || !INSTITUTIONAL_RESOURCE_TYPES.includes(value as InstitutionalResourceType)) {
      throw new BadRequestException("A supported institutional resource type is required.");
    }
  }

  async list(input: {
    resourceType?: string;
    status?: string;
    parentResourceType?: string;
    parentResourceId?: string;
    limit?: string | number;
  } = {}): Promise<{ items: Array<Omit<InstitutionalResourceDocument, "createdBy" | "studentResourceId">>; limit: number }> {
    const context = this.tenantContext.require();
    this.authorization.assertCurrentAllowed(
      { type: "institutional-resource-registry", tenantId: context.tenantId },
      "academic.resource.read",
      { requiredPermissions: ["academic.resource.read"] }
    );
    const filter: Filter<InstitutionalResourceDocument> = {};
    if (input.resourceType !== undefined) {
      this.assertType(input.resourceType);
      filter.resourceType = input.resourceType;
    }
    const status = input.status ?? "active";
    if (status !== "active" && status !== "archived" && status !== "all") {
      throw new BadRequestException("Resource status must be active, archived or all.");
    }
    if (status !== "all") filter.status = status;
    if ((input.parentResourceType === undefined) !== (input.parentResourceId === undefined)) {
      throw new BadRequestException("Parent resource type and identifier must be supplied together.");
    }
    if (input.parentResourceType !== undefined) {
      this.assertType(input.parentResourceType);
      this.assertIdentifier(input.parentResourceId, "parent resource identifier");
      filter.parentResourceType = input.parentResourceType;
      filter.parentResourceId = input.parentResourceId;
    }
    const limit = input.limit === undefined ? 50 : Number(input.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new BadRequestException("Resource list limit must be an integer from 1 to 100.");
    }
    const items = await this.resources.find(filter).sort({ displayName: 1, _id: 1 }).limit(limit)
      .project({ createdBy: 0, studentResourceId: 0 }).toArray();
    return { items, limit };
  }

  async create(input: CreateInstitutionalResourceInput): Promise<Omit<InstitutionalResourceDocument, "createdBy" | "studentResourceId">> {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw new BadRequestException("A resource registration object is required.");
    }
    this.assertType(input.resourceType);
    this.assertIdentifier(input.resourceId, "resource identifier");
    const displayName = typeof input.displayName === "string" ? input.displayName.trim() : "";
    if (!displayName || displayName.length > 200) {
      throw new BadRequestException("Resource display name must contain 1 to 200 characters.");
    }
    const hasStudentLink = input.studentResourceId !== undefined;
    if (input.resourceType === "enrollment" && !hasStudentLink) {
      throw new BadRequestException("Every enrollment must link to an explicit student resource in the active tenant.");
    }
    if (hasStudentLink) {
      this.assertIdentifier(input.studentResourceId, "student resource identifier");
      if (input.resourceType !== "enrollment") {
        throw new ConflictException("Only an enrollment can carry a student identity link.");
      }
    }
    const hasParentType = input.parentResourceType !== undefined;
    const hasParentId = input.parentResourceId !== undefined;
    if (input.resourceType === "enrollment" && (!hasParentType || input.parentResourceType !== "course_offering")) {
      throw new BadRequestException("An enrollment must be registered under its course offering.");
    }
    if (hasParentType !== hasParentId) {
      throw new BadRequestException("Parent resource type and identifier must be supplied together.");
    }
    if (hasParentType) {
      this.assertType(input.parentResourceType);
      this.assertIdentifier(input.parentResourceId, "parent resource identifier");
      if (!PARENT_TYPES[input.resourceType].includes(input.parentResourceType)) {
        throw new ConflictException("The selected parent resource type is not valid for this resource type.");
      }
    }

    const context = this.tenantContext.require();
    this.authorization.assertCurrentAllowed(
      { type: "institutional-resource-registry", tenantId: context.tenantId },
      "academic.resource.create",
      { requiredPermissions: ["academic.resource.create"] }
    );

    const created = await this.mongo.withTransaction(async (session) => {
      if (input.resourceType === "enrollment") {
        const offering = await this.offerings.findOne({
          _id: input.parentResourceId!, status: "active"
        }, session);
        if (!offering) throw new ConflictException("New enrolments can be registered only against an active course offering.");
        const duplicate = await this.resources.findOne({
          resourceType: "enrollment",
          parentResourceType: "course_offering",
          parentResourceId: input.parentResourceId!,
          studentResourceId: input.studentResourceId!,
          status: "active"
        }, session);
        if (duplicate) throw new ConflictException("This student is already actively enrolled in the selected course offering.");
      }
      if (hasParentType) {
        const parent = await this.resources.findOne({
          resourceType: input.parentResourceType!,
          resourceId: input.parentResourceId!,
          status: "active"
        }, session);
        if (!parent) throw new NotFoundException("An active parent resource was not found in this tenant.");
        // Serialize child registration with parent archival to prevent an orphaned child.
        const touched = await this.resources.updateOne(
          { _id: parent._id, status: "active", updatedAt: parent.updatedAt },
          { $set: { updatedAt: new Date(Math.max(Date.now(), parent.updatedAt.getTime() + 1)) } },
          session
        );
        if (touched.modifiedCount !== 1) {
          throw new ConflictException("The parent resource changed; reload and retry.");
        }
      }
      if (hasStudentLink) {
        const student = await this.resources.findOne({
          resourceType: "student",
          resourceId: input.studentResourceId!,
          status: "active"
        }, session);
        if (!student) throw new NotFoundException("An active student resource was not found in this tenant.");
        const touched = await this.resources.updateOne(
          { _id: student._id, status: "active", updatedAt: student.updatedAt },
          { $set: { updatedAt: new Date(Math.max(Date.now(), student.updatedAt.getTime() + 1)) } },
          session
        );
        if (touched.modifiedCount !== 1) {
          throw new ConflictException("The student resource changed; reload and retry.");
        }
      }
      const now = new Date();
      const resource: InstitutionalResourceDocument = {
        _id: randomUUID(),
        tenantId: context.tenantId,
        resourceType: input.resourceType,
        resourceId: input.resourceId,
        displayName,
        ...(hasParentType ? {
          parentResourceType: input.parentResourceType!,
          parentResourceId: input.parentResourceId!
        } : {}),
        ...(hasStudentLink ? { studentResourceId: input.studentResourceId! } : {}),
        status: "active",
        createdBy: context.subjectId,
        createdAt: now,
        updatedAt: now
      };
      try {
        await this.resources.insertOne(resource, session);
      } catch (error) {
        if ((error as { code?: number }).code === 11000) {
          throw new ConflictException("This resource is already registered in the active tenant.");
        }
        throw error;
      }
      await this.outbox.append({
        eventType: "academic.resource.registered",
        schemaVersion: 1,
        aggregateType: "institutional-resource",
        aggregateId: resource._id,
        payload: {
          resourceType: resource.resourceType,
          resourceId: resource.resourceId,
          actorSubjectId: context.subjectId,
          parentResourceType: resource.parentResourceType ?? null,
          parentResourceId: resource.parentResourceId ?? null,
          studentResourceId: resource.studentResourceId ?? null
        }
      }, session);
      const { createdBy: _createdBy, studentResourceId: _studentResourceId, ...safeResource } = resource;
      return safeResource;
    });
    return created;
  }

  async archive(resourceType: string, resourceId: string, input?: { reason?: string; expectedUpdatedAt?: string }): Promise<{ resourceType: InstitutionalResourceType; resourceId: string; status: "archived"; updatedAt: string }> {
    this.assertType(resourceType);
    this.assertIdentifier(resourceId, "resource identifier");
    if (resourceType === "enrollment") {
      if (!input || Object.keys(input).some(key => key !== "reason" && key !== "expectedUpdatedAt") ||
          typeof input.reason !== "string" || input.reason.trim().length < 5 || input.reason.trim().length > 500 ||
          typeof input.expectedUpdatedAt !== "string" || !Number.isFinite(Date.parse(input.expectedUpdatedAt)) ||
          new Date(input.expectedUpdatedAt).toISOString() !== input.expectedUpdatedAt) {
        throw new BadRequestException("Withdrawing an enrolment requires a 5–500 character reason and the current canonical updatedAt value.");
      }
    }
    const context = this.tenantContext.require();
    this.authorization.assertCurrentAllowed(
      { type: "institutional-resource-registry", tenantId: context.tenantId },
      "academic.resource.archive",
      { requiredPermissions: ["academic.resource.archive"] }
    );
    return this.mongo.withTransaction(async (session) => {
      const current = await this.resources.findOne({ resourceType, resourceId }, session);
      if (!current) throw new NotFoundException("Institutional resource was not found.");
      if (current.status !== "active") throw new ConflictException("Only active resources can be archived.");
      if (input?.expectedUpdatedAt !== undefined && current.updatedAt.toISOString() !== input.expectedUpdatedAt) {
        throw new ConflictException("The resource changed. Reload the latest record before archiving.");
      }
      if (resourceType === "student") {
        const linkedEnrollment = await this.resources.findOne({
          resourceType: "enrollment",
          studentResourceId: resourceId,
          status: "active"
        }, session);
        if (linkedEnrollment) {
          throw new ConflictException("A student with active linked enrollments cannot be archived.");
        }
      }
      const child = await this.resources.findOne({
        parentResourceType: resourceType,
        parentResourceId: resourceId,
        status: "active"
      }, session);
      if (child) throw new ConflictException("A resource with active child resources cannot be archived.");
      const updatedAt = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const updated = await this.resources.updateOne(
        { _id: current._id, status: "active", updatedAt: current.updatedAt },
        { $set: { status: "archived", updatedAt } },
        session
      );
      if (updated.modifiedCount !== 1) throw new ConflictException("Resource changed concurrently; reload and retry.");
      await this.outbox.append({
        eventType: "academic.resource.archived",
        schemaVersion: 1,
        aggregateType: "institutional-resource",
        aggregateId: current._id,
        payload: { resourceType, resourceId, ...(input?.reason ? { reason: input.reason.trim() } : {}), actorSubjectId: context.subjectId }
      }, session);
      return { resourceType, resourceId, status: "archived" as const, updatedAt: updatedAt.toISOString() };
    });
  }
}
