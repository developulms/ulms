import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { AuthorizationService } from "../authorization/authorization.service";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollection } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { AcademicOrganizationDocument, AcademicOrganizationStatus, ArchiveAcademicOrganizationInput, CreateAcademicOrganizationInput, RestoreAcademicOrganizationInput, UpdateAcademicOrganizationInput } from "./organization.types";
import { validateArchiveOrganizationInput, validateOrganizationInput, validateRestoreOrganizationInput, validateUpdateOrganizationInput } from "./organization.validation";

@Injectable()
export class AcademicOrganizationService {
  constructor(
    private readonly mongo: MongoService,
    private readonly tenantContext: TenantContextService,
    private readonly authorization: AuthorizationService,
    private readonly outbox: OutboxWriter,
    private readonly collections: TenantMongoCollectionFactory
  ) {}

  private get organizations(): TenantMongoCollection<AcademicOrganizationDocument> {
    // MongoService connects during module initialization; resolve the collection lazily.
    return this.collections.forCollection<AcademicOrganizationDocument>("academic_organizations");
  }

  async create(input: CreateAcademicOrganizationInput): Promise<AcademicOrganizationDocument> {
    validateOrganizationInput(input);
    const context = this.tenantContext.require();
    this.authorization.assertCurrentAllowed(
      { type: "academic-organization", tenantId: context.tenantId },
      "academic.organization.create",
      { requiredPermissions: ["academic.organization.create"] }
    );

    return this.mongo.withTransaction(async (session) => {
      let parent: AcademicOrganizationDocument | null = null;
      if (input.parentId) {
        parent = await this.organizations.findOne({ _id: input.parentId, status: "active" }, session);
        if (!parent) throw new NotFoundException("Parent academic organization was not found.");
        const allowedParents = input.type === "department" ? ["faculty", "school"] :
          input.type === "faculty" || input.type === "school" ? ["campus"] : [];
        if (!allowedParents.includes(parent.type)) {
          throw new ConflictException(`A ${input.type} cannot be placed under a ${parent.type}.`);
        }
      }

      const ancestorIds = parent ? [...parent.ancestorIds, parent._id] : [];
      if (ancestorIds.length > 3) {
        throw new ConflictException("Academic organization hierarchy exceeds the maximum supported depth.");
      }

      const now = new Date();
      if (parent) {
        // Serialize child creation with parent archival. Both operations write
        // the parent document, so MongoDB transaction conflict/retry prevents
        // a child from committing beneath a concurrently archived parent.
        const parentUpdatedAt = new Date(Math.max(now.getTime(), parent.updatedAt.getTime() + 1));
        const parentTouch = await this.organizations.updateOne(
          { _id: parent._id, status: "active", updatedAt: parent.updatedAt },
          { $set: { updatedAt: parentUpdatedAt, updatedBy: context.subjectId } },
          session
        );
        if (parentTouch.modifiedCount !== 1) {
          throw new ConflictException("Parent organization changed before the child was created; reload and retry.");
        }
      }
      const organization: AcademicOrganizationDocument = {
        _id: randomUUID(),
        tenantId: context.tenantId,
        code: input.code,
        name: input.name.trim(),
        type: input.type,
        parentId: parent?._id ?? null,
        ancestorIds,
        depth: ancestorIds.length,
        status: "active",
        createdBy: context.subjectId,
        updatedBy: context.subjectId,
        createdAt: now,
        updatedAt: now
      };

      try {
        await this.organizations.insertOne(organization, session);
      } catch (error) {
        if ((error as { code?: number }).code === 11000) {
          throw new ConflictException("An organization with this type and code already exists in this tenant.");
        }
        throw error;
      }

      await this.outbox.append({
        eventType: "academic.organization.created",
        schemaVersion: 1,
        aggregateType: "academic-organization",
        aggregateId: organization._id,
        payload: {
          organizationId: organization._id,
          organizationType: organization.type,
          parentId: organization.parentId
        }
      }, session);
      return organization;
    });
  }

  async getById(organizationId: string): Promise<AcademicOrganizationDocument> {
    const context = this.tenantContext.require();
    this.authorization.assertCurrentAllowed(
      { type: "academic-organization", id: organizationId, tenantId: context.tenantId },
      "academic.organization.read",
      { requiredPermissions: ["academic.organization.read"] }
    );
    const organization = await this.organizations.findOne({ _id: organizationId });
    if (!organization) throw new NotFoundException("Academic organization was not found.");
    return organization;
  }

  async update(
    organizationId: string,
    input: UpdateAcademicOrganizationInput
  ): Promise<AcademicOrganizationDocument> {
    validateUpdateOrganizationInput(input);
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async (session) => {
      const current = await this.organizations.findOne({ _id: organizationId }, session);
      if (!current) throw new NotFoundException("Academic organization was not found.");

      this.authorization.assertCurrentAllowed(
        {
          type: "academic-organization",
          id: current._id,
          tenantId: context.tenantId,
          attributes: { status: current.status, type: current.type }
        },
        "academic.organization.update",
        { requiredPermissions: ["academic.organization.update"] }
      );
      if (current.status !== "active") {
        throw new ConflictException("Only active academic organizations can be updated.");
      }
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) {
        throw new ConflictException("Academic organization changed before this update; reload and retry.");
      }

      const now = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const result = await this.organizations.updateOne(
        { _id: organizationId, status: "active", updatedAt: current.updatedAt },
        { $set: { name: input.name.trim(), updatedAt: now, updatedBy: context.subjectId } },
        session
      );
      if (result.modifiedCount !== 1) {
        throw new ConflictException("Academic organization changed before this update; reload and retry.");
      }

      await this.outbox.append({
        eventType: "academic.organization.updated",
        schemaVersion: 1,
        aggregateType: "academic-organization",
        aggregateId: organizationId,
        payload: { organizationId, changedFields: ["name"] }
      }, session);

      return { ...current, name: input.name.trim(), updatedAt: now, updatedBy: context.subjectId };
    });
  }

  async archive(
    organizationId: string,
    input: ArchiveAcademicOrganizationInput
  ): Promise<AcademicOrganizationDocument> {
    validateArchiveOrganizationInput(input);
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async (session) => {
      const current = await this.organizations.findOne({ _id: organizationId }, session);
      if (!current) throw new NotFoundException("Academic organization was not found.");

      this.authorization.assertCurrentAllowed(
        {
          type: "academic-organization",
          id: current._id,
          tenantId: context.tenantId,
          attributes: { status: current.status, type: current.type, depth: current.depth }
        },
        "academic.organization.archive",
        { requiredPermissions: ["academic.organization.archive"] }
      );
      if (current.status !== "active") {
        throw new ConflictException("Only active academic organizations can be archived.");
      }
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) {
        throw new ConflictException("Academic organization changed before archival; reload and retry.");
      }

      // Archive leaves only. An active child must never be left attached to an
      // archived parent; callers archive the hierarchy from the leaves upward.
      const activeChild = await this.organizations.findOne(
        { parentId: organizationId, status: "active" },
        session
      );
      if (activeChild) {
        throw new ConflictException("An academic organization with active child units cannot be archived.");
      }

      const now = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const result = await this.organizations.updateOne(
        { _id: organizationId, status: "active", updatedAt: current.updatedAt },
        { $set: { status: "archived", updatedAt: now, updatedBy: context.subjectId } },
        session
      );
      if (result.modifiedCount !== 1) {
        throw new ConflictException("Academic organization changed before archival; reload and retry.");
      }

      await this.outbox.append({
        eventType: "academic.organization.archived",
        schemaVersion: 1,
        aggregateType: "academic-organization",
        aggregateId: organizationId,
        payload: { organizationId, organizationType: current.type, parentId: current.parentId }
      }, session);

      return { ...current, status: "archived", updatedAt: now, updatedBy: context.subjectId };
    });
  }


  async restore(
    organizationId: string,
    input: RestoreAcademicOrganizationInput
  ): Promise<AcademicOrganizationDocument> {
    validateRestoreOrganizationInput(input);
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async (session) => {
      const current = await this.organizations.findOne({ _id: organizationId }, session);
      if (!current) throw new NotFoundException("Academic organization was not found.");

      this.authorization.assertCurrentAllowed(
        {
          type: "academic-organization",
          id: current._id,
          tenantId: context.tenantId,
          attributes: { status: current.status, type: current.type, depth: current.depth }
        },
        "academic.organization.restore",
        { requiredPermissions: ["academic.organization.restore"] }
      );
      if (current.status !== "archived") {
        throw new ConflictException("Only archived academic organizations can be restored.");
      }
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) {
        throw new ConflictException("Academic organization changed before restoration; reload and retry.");
      }

      if (current.parentId) {
        const parent = await this.organizations.findOne(
          { _id: current.parentId, status: "active" },
          session
        );
        if (!parent) {
          throw new ConflictException("Restore the parent organization before restoring this child unit.");
        }
        const allowedParents = current.type === "department" ? ["faculty", "school"] :
          current.type === "faculty" || current.type === "school" ? ["campus"] : [];
        if (!allowedParents.includes(parent.type)) {
          throw new ConflictException("The archived organization no longer has a valid active parent.");
        }
        // Serialize child restoration with parent archival just as child
        // creation does. A concurrent parent archive must conflict/retry.
        const parentUpdatedAt = new Date(Math.max(Date.now(), parent.updatedAt.getTime() + 1));
        const parentTouch = await this.organizations.updateOne(
          { _id: parent._id, status: "active", updatedAt: parent.updatedAt },
          { $set: { updatedAt: parentUpdatedAt, updatedBy: context.subjectId } },
          session
        );
        if (parentTouch.modifiedCount !== 1) {
          throw new ConflictException("Parent organization changed before restoration; reload and retry.");
        }
      }

      const now = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const result = await this.organizations.updateOne(
        { _id: organizationId, status: "archived", updatedAt: current.updatedAt },
        { $set: { status: "active", updatedAt: now, updatedBy: context.subjectId } },
        session
      );
      if (result.modifiedCount !== 1) {
        throw new ConflictException("Academic organization changed before restoration; reload and retry.");
      }

      await this.outbox.append({
        eventType: "academic.organization.restored",
        schemaVersion: 1,
        aggregateType: "academic-organization",
        aggregateId: organizationId,
        payload: { organizationId, organizationType: current.type, parentId: current.parentId }
      }, session);

      return { ...current, status: "active", updatedAt: now, updatedBy: context.subjectId };
    });
  }

  async listChildren(
    parentId?: string,
    status: AcademicOrganizationStatus = "active"
  ): Promise<AcademicOrganizationDocument[]> {
    if (status !== "active" && status !== "archived") {
      throw new BadRequestException("Organization status must be active or archived.");
    }
    const context = this.tenantContext.require();
    this.authorization.assertCurrentAllowed(
      { type: "academic-organization", tenantId: context.tenantId },
      "academic.organization.list",
      { requiredPermissions: ["academic.organization.read"] }
    );
    return this.organizations.find({ parentId: parentId ?? null, status })
      .sort({ type: 1, name: 1 }).limit(100).toArray();
  }
}
