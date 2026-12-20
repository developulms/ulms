import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { ClientSession } from "mongodb";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { AuthorizationService } from "../authorization/authorization.service";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import {
  CreateLearningDiscussionPostInput, CreateLearningDiscussionThreadInput,
  LearningDiscussionPost, LearningDiscussionThread, ModerateLearningDiscussionPostInput,
  UpdateLearningDiscussionThreadInput
} from "./learning-discussion.types";
import {
  validateCreateDiscussionPost, validateCreateDiscussionThread,
  validateModerateDiscussionPost, validateUpdateDiscussionThread
} from "./learning-discussion.validation";

interface Resource extends TenantOwnedDocument {
  _id: string; resourceType: string; resourceId: string; status: string;
  parentResourceId?: string; studentResourceId?: string;
}
interface Membership extends TenantOwnedDocument { subjectId: string; status: string; roles: string[]; }
interface IdentityLink extends TenantOwnedDocument {
  subjectId: string; studentResourceId: string; status: string; linkedAt: Date; linkedBy: string;
}
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

@Injectable()
export class LearningDiscussionService {
  constructor(
    private readonly mongo: MongoService,
    private readonly tenant: TenantContextService,
    private readonly authorization: AuthorizationService,
    private readonly collections: TenantMongoCollectionFactory,
    private readonly outbox: OutboxWriter
  ) {}

  private get threads() { return this.collections.forCollection<LearningDiscussionThread>("learning_discussion_threads"); }
  private get posts() { return this.collections.forCollection<LearningDiscussionPost>("learning_discussion_posts"); }
  private get resources() { return this.collections.forCollection<Resource>("tenant_resource_registry"); }
  private get memberships() { return this.collections.forCollection<Membership>("tenant_memberships"); }
  private get links() { return this.collections.forCollection<IdentityLink>("tenant_student_identity_links"); }

  private assertPermission(offeringId: string, permission: string, requireMfa = false) {
    const context = this.tenant.require();
    this.authorization.assertCurrentAllowed(
      { type: "course-offering", id: offeringId, tenantId: context.tenantId },
      permission,
      { requiredPermissions: [permission], ...(requireMfa ? { requireMfa: true } : {}) }
    );
    return context;
  }

  private async activeOffering(offeringId: string, session: ClientSession) {
    if (typeof offeringId !== "string" || !ID.test(offeringId)) {
      throw new BadRequestException("A valid course offering identifier is required.");
    }
    const offering = await this.resources.findOne({
      resourceType: "course_offering", resourceId: offeringId, status: "active"
    }, session);
    if (!offering) throw new NotFoundException("An active course offering in this tenant is required.");
    return offering;
  }

  /** Every participant needs an active tenant membership; student roles additionally need a verified identity link and active enrolment. */
  private async assertCourseMembership(offeringId: string, session: ClientSession): Promise<void> {
    const context = this.tenant.require();
    const membership = await this.memberships.findOne({ subjectId: context.subjectId, status: "active" }, session);
    if (!membership || membership.tenantId !== context.tenantId || !Array.isArray(membership.roles)) {
      throw new ForbiddenException("An active tenant membership is required for course discussions.");
    }
    if (!membership.roles.includes("student")) return;

    const activeLinks = await this.links.find({ subjectId: context.subjectId, status: "ACTIVE" }, session).limit(2).toArray();
    if (activeLinks.length !== 1 || activeLinks[0].tenantId !== context.tenantId ||
        activeLinks[0].subjectId !== context.subjectId || !ID.test(activeLinks[0].studentResourceId) ||
        !(activeLinks[0].linkedAt instanceof Date) || !Number.isFinite(activeLinks[0].linkedAt.getTime()) ||
        !ID.test(activeLinks[0].linkedBy)) {
      throw new ForbiddenException("Exactly one valid active student identity link is required.");
    }
    const student = await this.resources.findOne({
      resourceType: "student", resourceId: activeLinks[0].studentResourceId, status: "active"
    }, session);
    if (!student) throw new ForbiddenException("The linked active student record is unavailable.");
    const enrollment = await this.resources.findOne({
      resourceType: "enrollment", studentResourceId: student.resourceId,
      parentResourceId: offeringId, status: "active"
    }, session);
    if (!enrollment) throw new ForbiddenException("An active enrolment in this course offering is required.");
  }

  async listThreads(courseOfferingId: string, rawLimit?: string) {
    this.assertPermission(courseOfferingId, "learning.discussion.read");
    const limit = rawLimit === undefined ? 50 : Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new BadRequestException("Discussion page size must be from 1 to 100.");
    }
    return this.mongo.withTransaction(async session => {
      await this.activeOffering(courseOfferingId, session);
      await this.assertCourseMembership(courseOfferingId, session);
      const items = await this.threads.find({
        courseOfferingId, status: { $in: ["open", "locked"] }
      }, session).sort({ lastPostAt: -1, _id: -1 }).limit(limit).toArray();
      return { items, limit };
    });
  }

  async createThread(input: CreateLearningDiscussionThreadInput) {
    validateCreateDiscussionThread(input);
    const context = this.assertPermission(input.courseOfferingId, "learning.discussion.create");
    return this.mongo.withTransaction(async session => {
      await this.activeOffering(input.courseOfferingId, session);
      await this.assertCourseMembership(input.courseOfferingId, session);
      const now = new Date();
      const thread: LearningDiscussionThread = {
        _id: randomUUID(), tenantId: context.tenantId, courseOfferingId: input.courseOfferingId,
        title: input.title, status: "open", createdBy: context.subjectId,
        createdAt: now, updatedAt: now, lastPostAt: now
      };
      await this.threads.insertOne(thread, session);
      await this.outbox.append({
        eventType: "learning.discussion.thread.created", schemaVersion: 1,
        aggregateType: "learning-discussion-thread", aggregateId: thread._id,
        payload: { courseOfferingId: thread.courseOfferingId }
      }, session);
      return thread;
    });
  }

  async listPosts(threadId: string, rawLimit?: string) {
    if (typeof threadId !== "string" || !ID.test(threadId)) throw new BadRequestException("A valid discussion thread identifier is required.");
    const context = this.tenant.require();
    return this.mongo.withTransaction(async session => {
      const thread = await this.threads.findOne({ _id: threadId }, session);
      if (!thread) throw new NotFoundException("Discussion thread was not found.");
      this.assertPermission(thread.courseOfferingId, "learning.discussion.read");
      await this.activeOffering(thread.courseOfferingId, session);
      await this.assertCourseMembership(thread.courseOfferingId, session);
      const limit = rawLimit === undefined ? 100 : Number(rawLimit);
      if (!Number.isInteger(limit) || limit < 1 || limit > 200) throw new BadRequestException("Discussion post page size must be from 1 to 200.");
      const canModerate = context.principal?.permissions?.includes("learning.discussion.moderate") === true;
      const filter = canModerate ? { threadId } : { threadId, status: "visible" as const };
      const items = await this.posts.find(filter, session).sort({ createdAt: 1, _id: 1 }).limit(limit).toArray();
      return { thread, items, limit };
    });
  }

  async createPost(threadId: string, input: CreateLearningDiscussionPostInput) {
    validateCreateDiscussionPost(input);
    if (typeof threadId !== "string" || !ID.test(threadId)) throw new BadRequestException("A valid discussion thread identifier is required.");
    const context = this.tenant.require();
    return this.mongo.withTransaction(async session => {
      const thread = await this.threads.findOne({ _id: threadId }, session);
      if (!thread) throw new NotFoundException("Discussion thread was not found.");
      this.assertPermission(thread.courseOfferingId, "learning.discussion.post");
      await this.activeOffering(thread.courseOfferingId, session);
      await this.assertCourseMembership(thread.courseOfferingId, session);
      if (thread.status !== "open") throw new ConflictException("This discussion thread is not accepting new posts.");
      const now = new Date(Math.max(Date.now(), thread.updatedAt.getTime() + 1));
      const post: LearningDiscussionPost = {
        _id: randomUUID(), tenantId: context.tenantId, threadId, courseOfferingId: thread.courseOfferingId,
        authorSubjectId: context.subjectId, body: input.body, status: "visible", createdAt: now, updatedAt: now
      };
      await this.posts.insertOne(post, session);
      const updated = await this.threads.updateOne(
        { _id: threadId, status: "open", updatedAt: thread.updatedAt },
        { $set: { lastPostAt: now, updatedAt: now } }, session
      );
      if (updated.modifiedCount !== 1) throw new ConflictException("Discussion thread changed; reload and retry.");
      await this.outbox.append({
        eventType: "learning.discussion.post.created", schemaVersion: 1,
        aggregateType: "learning-discussion-thread", aggregateId: threadId,
        payload: { postId: post._id, courseOfferingId: thread.courseOfferingId }
      }, session);
      return post;
    });
  }

  async moderatePost(postId: string, input: ModerateLearningDiscussionPostInput) {
    validateModerateDiscussionPost(input);
    if (typeof postId !== "string" || !ID.test(postId)) throw new BadRequestException("A valid discussion post identifier is required.");
    const context = this.tenant.require();
    return this.mongo.withTransaction(async session => {
      const post = await this.posts.findOne({ _id: postId }, session);
      if (!post) throw new NotFoundException("Discussion post was not found.");
      this.assertPermission(post.courseOfferingId, "learning.discussion.moderate", true);
      await this.activeOffering(post.courseOfferingId, session);
      await this.assertCourseMembership(post.courseOfferingId, session);
      if (post.updatedAt.toISOString() !== input.expectedUpdatedAt) throw new ConflictException("Discussion post changed; reload and retry.");
      const now = new Date(Math.max(Date.now(), post.updatedAt.getTime() + 1));
      const result = await this.posts.updateOne(
        { _id: postId, updatedAt: post.updatedAt },
        { $set: { status: input.status, moderationReason: input.reason, moderatedBy: context.subjectId, moderatedAt: now, updatedAt: now } },
        session
      );
      if (result.modifiedCount !== 1) throw new ConflictException("Discussion post changed; reload and retry.");
      await this.outbox.append({
        eventType: "learning.discussion.post.moderated", schemaVersion: 1,
        aggregateType: "learning-discussion-post", aggregateId: postId,
        payload: { threadId: post.threadId, status: input.status }
      }, session);
      return { ...post, status: input.status, moderationReason: input.reason, moderatedBy: context.subjectId, moderatedAt: now, updatedAt: now };
    });
  }

  async updateThread(threadId: string, input: UpdateLearningDiscussionThreadInput) {
    validateUpdateDiscussionThread(input);
    if (typeof threadId !== "string" || !ID.test(threadId)) throw new BadRequestException("A valid discussion thread identifier is required.");
    const context = this.tenant.require();
    return this.mongo.withTransaction(async session => {
      const thread = await this.threads.findOne({ _id: threadId }, session);
      if (!thread) throw new NotFoundException("Discussion thread was not found.");
      this.assertPermission(thread.courseOfferingId, "learning.discussion.moderate", true);
      await this.activeOffering(thread.courseOfferingId, session);
      await this.assertCourseMembership(thread.courseOfferingId, session);
      if (thread.updatedAt.toISOString() !== input.expectedUpdatedAt) throw new ConflictException("Discussion thread changed; reload and retry.");
      const now = new Date(Math.max(Date.now(), thread.updatedAt.getTime() + 1));
      const result = await this.threads.updateOne(
        { _id: threadId, updatedAt: thread.updatedAt },
        { $set: { status: input.status, updatedAt: now } }, session
      );
      if (result.modifiedCount !== 1) throw new ConflictException("Discussion thread changed; reload and retry.");
      await this.outbox.append({
        eventType: "learning.discussion.thread.status.changed", schemaVersion: 1,
        aggregateType: "learning-discussion-thread", aggregateId: threadId,
        payload: { status: input.status }
      }, session);
      return { ...thread, status: input.status, updatedAt: now };
    });
  }
}
