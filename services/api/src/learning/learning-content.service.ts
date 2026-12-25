import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { MongoService } from "../database/mongo.service";
import { AuthorizationService } from "../authorization/authorization.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { LearningContentDocument, LearningContentVersionDocument, CreateLearningContentInput, UpdateLearningContentInput } from "./learning-content.types";
import { validateCreateLearningContent, validateUpdateLearningContent } from "./learning-content.validation";

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

@Injectable()
export class LearningContentService {
  constructor(private readonly mongo: MongoService, private readonly tenant: TenantContextService,
    private readonly authorization: AuthorizationService, private readonly outbox: OutboxWriter,
    private readonly collections: TenantMongoCollectionFactory) {}
  private get content() { return this.collections.forCollection<LearningContentDocument>("learning_content_items"); }
  private get versionsCollection() { return this.collections.forCollection<LearningContentVersionDocument>("learning_content_versions"); }
  private assertId(value: string) {
    if (typeof value !== "string" || !IDENTIFIER.test(value)) throw new BadRequestException("A valid learning content identifier is required.");
  }
  private assertOwner(item: LearningContentDocument, permission: string) {
    const context = this.tenant.require();
    this.authorization.assertCurrentAllowed(
      { type: "learning-content", id: item._id, tenantId: context.tenantId, attributes: { status: item.status, courseOfferingId: item.courseOfferingId } },
      permission, { requiredPermissions: [permission] }
    );
    if (item.createdBy !== context.subjectId) throw new ForbiddenException("Only the learning content creator may manage this item.");
    return context;
  }
  async list(courseOfferingId: string) {
    this.assertId(courseOfferingId);
    const context = this.tenant.require();
    const offering = await this.collections.forCollection<{_id:string;tenantId:string;resourceType:string;resourceId:string;status:string}>("tenant_resource_registry")
      .findOne({ resourceType: "course_offering", resourceId: courseOfferingId, status: "active" });
    if (!offering) throw new NotFoundException("An active course offering in this tenant is required.");
    this.authorization.assertCurrentAllowed(
      { type: "course-offering", id: courseOfferingId, tenantId: context.tenantId, attributes: { status: offering.status } },
      "learning.content.read", { requiredPermissions: ["learning.content.read"] }
    );
    const items = await this.content.find({ courseOfferingId, $or: [{ status: "published" }, { status: "draft", createdBy: context.subjectId }] })
      .sort({ updatedAt: -1, _id: 1 }).limit(200).toArray();
    const versions = await this.versionsCollection.find({ contentId: { $in: items.map(item => item._id) }, status: { $in: ["published", "draft"] } })
      .sort({ version: -1 }).limit(500).toArray();
    const latestPublished = new Map<string, LearningContentVersionDocument>();
    const latestDraft = new Map<string, LearningContentVersionDocument>();
    for (const version of versions) {
      if (version.status === "published" && !latestPublished.has(version.contentId)) latestPublished.set(version.contentId, version);
      if (version.status === "draft" && !latestDraft.has(version.contentId)) latestDraft.set(version.contentId, version);
    }
    return { items: items.map(item => ({
      _id: item._id, courseOfferingId: item.courseOfferingId, contentType: item.contentType, title: item.title,
      status: item.status, currentPublishedVersion: item.currentPublishedVersion,
      published: latestPublished.get(item._id) ? this.versionProjection(latestPublished.get(item._id)!) : null,
      draft: latestDraft.get(item._id) ? this.versionProjection(latestDraft.get(item._id)!) : null,
      createdAt: item.createdAt, updatedAt: item.updatedAt
    })), limit: 200 };
  }
  async create(input: CreateLearningContentInput) {
    validateCreateLearningContent(input);
    const context = this.tenant.require();
    return this.mongo.withTransaction(async session => {
      const offering = await this.collections.forCollection<{_id:string;tenantId:string;resourceType:string;resourceId:string;status:string}>("tenant_resource_registry")
        .findOne({ resourceType: "course_offering", resourceId: input.courseOfferingId, status: "active" }, session);
      if (!offering) throw new NotFoundException("An active course offering in this tenant is required.");
      this.authorization.assertCurrentAllowed(
        { type: "course-offering", id: input.courseOfferingId, tenantId: context.tenantId, attributes: { status: offering.status } },
        "learning.content.manage", { requiredPermissions: ["learning.content.manage"] }
      );
      const now = new Date();
      const item: LearningContentDocument = {
        _id: randomUUID(), tenantId: context.tenantId, courseOfferingId: input.courseOfferingId,
        contentType: input.contentType, title: input.title, status: "draft", currentPublishedVersion: null,
        createdBy: context.subjectId, updatedBy: context.subjectId, createdAt: now, updatedAt: now
      };
      const version: LearningContentVersionDocument = {
        _id: randomUUID(), tenantId: context.tenantId, contentId: item._id, version: 1,
        body: input.body, ...(input.resourceUrl ? { resourceUrl: input.resourceUrl } : {}),
        status: "draft", createdBy: context.subjectId, createdAt: now, updatedAt: now, publishedAt: null
      };
      await this.content.insertOne(item, session);
      await this.versionsCollection.insertOne(version, session);
      await this.outbox.append({ eventType: "learning.content.created", schemaVersion: 1,
        aggregateType: "learning-content", aggregateId: item._id,
        payload: { courseOfferingId: item.courseOfferingId, contentType: item.contentType, actorSubjectId: context.subjectId } }, session);
      return { ...this.itemProjection(item), draft: this.versionProjection(version) };
    });
  }
  async revise(contentId: string, input: UpdateLearningContentInput) {
    this.assertId(contentId); validateUpdateLearningContent(input);
    return this.mongo.withTransaction(async session => {
      const item = await this.content.findOne({ _id: contentId }, session);
      if (!item) throw new NotFoundException("Learning content was not found.");
      const context = this.assertOwner(item, "learning.content.manage");
      if (item.status === "archived") throw new ConflictException("Archived learning content cannot be revised.");
      if (item.updatedAt.toISOString() !== input.expectedUpdatedAt) throw new ConflictException("Learning content changed; reload before creating a revision.");
      const previous = await this.versionsCollection.find({ contentId }, session).sort({ version: -1 }).limit(1).toArray();
      const current = previous[0];
      if (!current) throw new ConflictException("The learning content version history is missing.");
      const now = new Date();
      if (current.status === "draft") {
        await this.versionsCollection.updateOne({ _id: current._id, status: "draft" }, { $set: { status: "superseded", updatedAt: now } }, session);
      }
      const version: LearningContentVersionDocument = {
        _id: randomUUID(), tenantId: context.tenantId, contentId, version: current.version + 1,
        body: input.body ?? current.body,
        ...((input.resourceUrl ?? current.resourceUrl) ? { resourceUrl: input.resourceUrl ?? current.resourceUrl } : {}),
        status: "draft", createdBy: context.subjectId, createdAt: now, updatedAt: now, publishedAt: null
      };
      const updated = await this.content.updateOne({ _id: contentId, updatedAt: item.updatedAt, status: { $ne: "archived" } },
        { $set: { title: input.title ?? item.title, updatedBy: context.subjectId, updatedAt: now } }, session);
      if (!updated.matchedCount) throw new ConflictException("Learning content changed concurrently; reload and retry.");
      await this.versionsCollection.insertOne(version, session);
      await this.outbox.append({ eventType: "learning.content.version.created", schemaVersion: 1,
        aggregateType: "learning-content", aggregateId: contentId,
        payload: { version: version.version, actorSubjectId: context.subjectId } }, session);
      return { ...this.itemProjection({ ...item, title: input.title ?? item.title, updatedBy: context.subjectId, updatedAt: now }), draft: this.versionProjection(version) };
    });
  }
  async publish(contentId: string) {
    this.assertId(contentId);
    return this.mongo.withTransaction(async session => {
      const item = await this.content.findOne({ _id: contentId }, session);
      if (!item) throw new NotFoundException("Learning content was not found.");
      const context = this.assertOwner(item, "learning.content.publish");
      if (item.status === "archived") throw new ConflictException("Archived learning content cannot be published.");
      const drafts = await this.versionsCollection.find({ contentId, status: "draft" }, session).sort({ version: -1 }).limit(1).toArray();
      if (drafts.length !== 1) throw new ConflictException("A latest draft version is required to publish.");
      const draft = drafts[0], now = new Date();
      const updated = await this.versionsCollection.updateOne({ _id: draft._id, status: "draft" },
        { $set: { status: "published", publishedAt: now, updatedAt: now } }, session);
      if (!updated.matchedCount) throw new ConflictException("The draft version was published concurrently.");
      const itemUpdated = await this.content.updateOne({ _id: item._id, updatedAt: item.updatedAt, status: { $ne: "archived" } },
        { $set: { status: "published", currentPublishedVersion: draft.version, updatedBy: context.subjectId, updatedAt: now } }, session);
      if (!itemUpdated.matchedCount) throw new ConflictException("Learning content changed concurrently; reload and retry.");
      await this.outbox.append({ eventType: "learning.content.published", schemaVersion: 1,
        aggregateType: "learning-content", aggregateId: item._id,
        payload: { version: draft.version, actorSubjectId: context.subjectId } }, session);
      return { ...this.itemProjection({ ...item, status: "published", currentPublishedVersion: draft.version, updatedBy: context.subjectId, updatedAt: now }), published: this.versionProjection({ ...draft, status: "published", publishedAt: now, updatedAt: now }) };
    });
  }
  async archive(contentId: string) {
    this.assertId(contentId);
    return this.mongo.withTransaction(async session => {
      const item = await this.content.findOne({ _id: contentId }, session);
      if (!item) throw new NotFoundException("Learning content was not found.");
      const context = this.assertOwner(item, "learning.content.manage");
      if (item.status === "archived") return this.itemProjection(item);
      const now = new Date();
      const result = await this.content.updateOne({ _id: contentId, updatedAt: item.updatedAt },
        { $set: { status: "archived", updatedBy: context.subjectId, updatedAt: now } }, session);
      if (!result.matchedCount) throw new ConflictException("Learning content changed concurrently; reload and retry.");
      await this.outbox.append({ eventType: "learning.content.archived", schemaVersion: 1,
        aggregateType: "learning-content", aggregateId: contentId,
        payload: { actorSubjectId: context.subjectId } }, session);
      return this.itemProjection({ ...item, status: "archived", updatedBy: context.subjectId, updatedAt: now });
    });
  }
  async versions(contentId: string) {
    this.assertId(contentId);
    const item = await this.content.findOne({ _id: contentId });
    if (!item) throw new NotFoundException("Learning content was not found.");
    this.assertOwner(item, "learning.content.read");
    const rows = await this.versionsCollection.find({ contentId }).sort({ version: -1, _id: 1 }).limit(100).toArray();
    return { items: rows.map(row => this.versionProjection(row)), limit: 100 };
  }
  private itemProjection(item: LearningContentDocument) {
    return { _id: item._id, courseOfferingId: item.courseOfferingId, contentType: item.contentType, title: item.title,
      status: item.status, currentPublishedVersion: item.currentPublishedVersion, createdAt: item.createdAt, updatedAt: item.updatedAt };
  }
  private versionProjection(version: LearningContentVersionDocument) {
    return { _id: version._id, contentId: version.contentId, version: version.version, body: version.body,
      resourceUrl: version.resourceUrl ?? null, status: version.status, createdBy: version.createdBy,
      createdAt: version.createdAt, publishedAt: version.publishedAt };
  }
}
