import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { MongoService } from "../database/mongo.service";
import { AuthorizationService } from "../authorization/authorization.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import {
  CreateCommunicationTemplateInput,
  CreateCommunicationTemplateVersionInput,
  PublishCommunicationTemplateVersionInput,
  TenantCommunicationTemplate,
  TenantCommunicationTemplateVersion
} from "./templates.types";
import {
  validateCreateCommunicationTemplate,
  validateCreateCommunicationTemplateVersion,
  validatePublishCommunicationTemplateVersion
} from "./templates.validation";

@Injectable()
export class CommunicationTemplatesService {
  constructor(
    private readonly mongo: MongoService,
    private readonly context: TenantContextService,
    private readonly authorization: AuthorizationService,
    private readonly collections: TenantMongoCollectionFactory,
    private readonly outbox: OutboxWriter
  ) {}

  private get templates() {
    return this.collections.forCollection<TenantCommunicationTemplate>("tenant_communication_templates");
  }

  private get versions() {
    return this.collections.forCollection<TenantCommunicationTemplateVersion>("tenant_communication_template_versions");
  }

  private assert(action: string, template?: TenantCommunicationTemplate) {
    const context = this.context.require();
    this.authorization.assertCurrentAllowed(
      { type: "communication-template", ...(template ? { id: template._id, attributes: { status: template.status, locale: template.locale } } : {}), tenantId: context.tenantId },
      action,
      { requiredPermissions: [action] }
    );
    return context;
  }

  async list() {
    this.assert("communications.template.read");
    return this.templates.find({ status: "active" }).sort({ name: 1, locale: 1, _id: 1 }).limit(100).toArray();
  }

  async create(input: CreateCommunicationTemplateInput) {
    validateCreateCommunicationTemplate(input);
    const context = this.assert("communications.template.manage");
    return this.mongo.withTransaction(async session => {
      const now = new Date();
      const templateId = randomUUID();
      const template: TenantCommunicationTemplate = {
        _id: templateId, tenantId: context.tenantId, code: input.code.trim(),
        name: input.name.trim(), locale: input.locale, status: "active",
        currentPublishedVersion: null, createdBy: context.subjectId, updatedBy: context.subjectId,
        createdAt: now, updatedAt: now
      };
      const version: TenantCommunicationTemplateVersion = {
        _id: randomUUID(), tenantId: context.tenantId, templateId, version: 1,
        subject: input.subject.trim(), body: input.body.trim(), variables: [...input.variables],
        status: "draft", createdBy: context.subjectId, createdAt: now, updatedAt: now, publishedAt: null
      };
      try {
        await this.templates.insertOne(template, session);
      } catch (error) {
        if (error && typeof error === "object" && "code" in error && error.code === 11000) {
          throw new ConflictException("A template with this code and locale already exists in this tenant.");
        }
        throw error;
      }
      await this.versions.insertOne(version, session);
      await this.outbox.append({
        eventType: "communications.template.created", schemaVersion: 1,
        aggregateType: "communication-template", aggregateId: templateId,
        payload: { code: template.code, locale: template.locale, version: 1 }
      }, session);
      return { template, version };
    });
  }

  async listVersions(templateId: string) {
    const template = await this.templates.findOne({ _id: templateId });
    if (!template) throw new NotFoundException("Communication template was not found.");
    this.assert("communications.template.read", template);
    return this.versions.find({ templateId }).sort({ version: -1 }).limit(100).toArray();
  }

  async createVersion(templateId: string, input: CreateCommunicationTemplateVersionInput) {
    validateCreateCommunicationTemplateVersion(input);
    return this.mongo.withTransaction(async session => {
      const template = await this.templates.findOne({ _id: templateId }, session);
      if (!template) throw new NotFoundException("Communication template was not found.");
      const context = this.assert("communications.template.manage", template);
      if (template.status !== "active") throw new ConflictException("Retired templates cannot receive new versions.");
      if (template.updatedAt.toISOString() !== input.expectedUpdatedAt) {
        throw new ConflictException("Template changed before version creation; reload and retry.");
      }
      const latest = await this.versions.find({ templateId }, session).sort({ version: -1 }).limit(1).toArray();
      const nextVersion = (latest[0]?.version ?? 0) + 1;
      const now = new Date(Math.max(Date.now(), template.updatedAt.getTime() + 1));
      const version: TenantCommunicationTemplateVersion = {
        _id: randomUUID(), tenantId: context.tenantId, templateId, version: nextVersion,
        subject: input.subject.trim(), body: input.body.trim(), variables: [...input.variables],
        status: "draft", createdBy: context.subjectId, createdAt: now, updatedAt: now, publishedAt: null
      };
      const result = await this.templates.updateOne(
        { _id: templateId, updatedAt: template.updatedAt, status: "active" },
        { $set: { updatedAt: now, updatedBy: context.subjectId } },
        session
      );
      if (result.modifiedCount !== 1) throw new ConflictException("Template changed before version creation; reload and retry.");
      await this.versions.insertOne(version, session);
      await this.outbox.append({
        eventType: "communications.template.version.created", schemaVersion: 1,
        aggregateType: "communication-template", aggregateId: templateId,
        payload: { version: nextVersion }
      }, session);
      return version;
    });
  }

  async publishVersion(templateId: string, versionNumber: number, input: PublishCommunicationTemplateVersionInput) {
    validatePublishCommunicationTemplateVersion(input);
    if (!Number.isInteger(versionNumber) || versionNumber < 1 || versionNumber > 10000) {
      throw new BadRequestException("Template version number is invalid.");
    }
    return this.mongo.withTransaction(async session => {
      const template = await this.templates.findOne({ _id: templateId }, session);
      if (!template) throw new NotFoundException("Communication template was not found.");
      const context = this.assert("communications.template.publish", template);
      if (template.status !== "active") throw new ConflictException("Retired templates cannot be published.");
      if (template.updatedAt.toISOString() !== input.expectedUpdatedAt) {
        throw new ConflictException("Template changed before publication; reload and retry.");
      }
      const version = await this.versions.findOne({ templateId, version: versionNumber }, session);
      if (!version) throw new NotFoundException("Template version was not found.");
      if (version.status !== "draft") throw new ConflictException("Only a draft template version can be published.");
      const now = new Date(Math.max(Date.now(), template.updatedAt.getTime() + 1));
      const updatedVersion = await this.versions.updateOne(
        { _id: version._id, templateId, status: "draft" },
        { $set: { status: "published", publishedAt: now, updatedAt: now } },
        session
      );
      if (updatedVersion.modifiedCount !== 1) throw new ConflictException("Template version changed before publication.");
      const updatedTemplate = await this.templates.updateOne(
        { _id: templateId, updatedAt: template.updatedAt, status: "active" },
        { $set: { currentPublishedVersion: versionNumber, updatedAt: now, updatedBy: context.subjectId } },
        session
      );
      if (updatedTemplate.modifiedCount !== 1) throw new ConflictException("Template changed before publication.");
      await this.outbox.append({
        eventType: "communications.template.version.published", schemaVersion: 1,
        aggregateType: "communication-template", aggregateId: templateId,
        payload: { version: versionNumber, previousPublishedVersion: template.currentPublishedVersion }
      }, session);
      return { ...version, status: "published" as const, publishedAt: now, updatedAt: now };
    });
  }
}
