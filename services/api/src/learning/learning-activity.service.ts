import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { MongoService } from "../database/mongo.service";
import { AuthorizationService } from "../authorization/authorization.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";
import { LearningAssignmentDocument } from "./learning.types";
import { LearningContentDocument } from "./learning-content.types";
import { CreateLearningActivityInput, LearningActivityDocument, LearningActivityCompletionDocument } from "./learning-activity.types";
import { validateCreateLearningActivity } from "./learning-activity.validation";

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
interface Resource extends TenantOwnedDocument {
  _id: string; resourceType: string; resourceId: string; status: string; parentResourceId?: string; studentResourceId?: string;
}
interface Membership extends TenantOwnedDocument {
  subjectId: string; status: string; roles: string[];
}
interface StudentLink extends TenantOwnedDocument {
  subjectId: string; studentResourceId: string; status: string; linkedAt: Date; linkedBy: string;
}
@Injectable()
export class LearningActivityService {
  constructor(private readonly mongo: MongoService, private readonly tenant: TenantContextService,
    private readonly auth: AuthorizationService, private readonly outbox: OutboxWriter,
    private readonly collections: TenantMongoCollectionFactory) {}
  private get activities() { return this.collections.forCollection<LearningActivityDocument>("learning_activities"); }
  private get completions() { return this.collections.forCollection<LearningActivityCompletionDocument>("learning_activity_completions"); }
  private get resources() { return this.collections.forCollection<Resource>("tenant_resource_registry"); }
  private get memberships() { return this.collections.forCollection<Membership>("tenant_memberships"); }
  private get links() { return this.collections.forCollection<StudentLink>("tenant_student_identity_links"); }
  private assertId(value: string) { if (typeof value !== "string" || !ID.test(value)) throw new BadRequestException("A valid activity identifier is required."); }
  private assertOwner(activity: LearningActivityDocument, permission: string) {
    const context = this.tenant.require();
    this.auth.assertCurrentAllowed({ type: "learning-activity", id: activity._id, tenantId: context.tenantId, attributes: { status: activity.status } },
      permission, { requiredPermissions: [permission] });
    if (activity.createdBy !== context.subjectId) throw new ForbiddenException("Only the activity creator may manage this activity.");
    return context;
  }
  private async activeOffering(courseOfferingId: string, session?: import("mongodb").ClientSession) {
    const offering = await this.resources.findOne({ resourceType: "course_offering", resourceId: courseOfferingId, status: "active" }, session);
    if (!offering) throw new NotFoundException("An active course offering in this tenant is required.");
    return offering;
  }
  async create(input: CreateLearningActivityInput) {
    const availability = validateCreateLearningActivity(input);
    const context = this.tenant.require();
    return this.mongo.withTransaction(async session => {
      const offering = await this.activeOffering(input.courseOfferingId, session);
      this.auth.assertCurrentAllowed({ type: "course-offering", id: input.courseOfferingId, tenantId: context.tenantId, attributes: { status: offering.status } },
        "learning.activity.manage", { requiredPermissions: ["learning.activity.manage"], conditions: [{ path: "resource.attributes.status", operator: "equals", value: "active" }] });
      if (input.contentId) {
        const content = await this.collections.forCollection<LearningContentDocument>("learning_content_items").findOne({ _id: input.contentId, courseOfferingId: input.courseOfferingId, status: "published" }, session);
        if (!content || content.currentPublishedVersion === null) throw new BadRequestException("Linked content must be published in the same course offering.");
      }
      if (input.assignmentId) {
        const assignment = await this.collections.forCollection<LearningAssignmentDocument>("learning_assignments").findOne({ _id: input.assignmentId, courseOfferingId: input.courseOfferingId, status: "published" }, session);
        if (!assignment) throw new BadRequestException("Linked assignment must be published in the same course offering.");
      }
      const now = new Date();
      const activity: LearningActivityDocument = {
        _id: randomUUID(), tenantId: context.tenantId, courseOfferingId: input.courseOfferingId,
        activityType: input.activityType, title: input.title, instructions: input.instructions,
        ...(input.contentId ? { contentId: input.contentId } : {}),
        ...(input.assignmentId ? { assignmentId: input.assignmentId } : {}),
        completionMode: input.completionMode,
        ...(availability.opensAt ? { opensAt: availability.opensAt } : {}),
        ...(availability.closesAt ? { closesAt: availability.closesAt } : {}),
        status: "draft", createdBy: context.subjectId, updatedBy: context.subjectId, createdAt: now, updatedAt: now
      };
      await this.activities.insertOne(activity, session);
      await this.outbox.append({ eventType: "learning.activity.created", schemaVersion: 1,
        aggregateType: "learning-activity", aggregateId: activity._id,
        payload: { courseOfferingId: activity.courseOfferingId, activityType: activity.activityType, actorSubjectId: context.subjectId } }, session);
      return this.projection(activity);
    });
  }
  async list(courseOfferingId: string) {
    this.assertId(courseOfferingId);
    const context = this.tenant.require();
    const offering = await this.activeOffering(courseOfferingId);
    this.auth.assertCurrentAllowed({ type: "course-offering", id: courseOfferingId, tenantId: context.tenantId, attributes: { status: offering.status } },
      "learning.activity.read", { requiredPermissions: ["learning.activity.read"], conditions: [{ path: "resource.attributes.status", operator: "equals", value: "active" }] });
    const rows = await this.activities.find({ courseOfferingId, $or: [{ status: "published" }, { status: "draft", createdBy: context.subjectId }] })
      .sort({ createdAt: -1, _id: 1 }).limit(200).toArray();
    return { items: rows.map(row => this.projection(row)), limit: 200 };
  }
  async publish(activityId: string) {
    this.assertId(activityId);
    return this.mongo.withTransaction(async session => {
      const activity = await this.activities.findOne({ _id: activityId }, session);
      if (!activity) throw new NotFoundException("Learning activity was not found.");
      const context = this.assertOwner(activity, "learning.activity.manage");
      await this.activeOffering(activity.courseOfferingId, session);
      if (activity.contentId) {
        const linkedContent = await this.collections.forCollection<LearningContentDocument>("learning_content_items").findOne({ _id: activity.contentId, courseOfferingId: activity.courseOfferingId, status: "published" }, session);
        if (!linkedContent || linkedContent.currentPublishedVersion === null) throw new ConflictException("Linked learning content is no longer published.");
      }
      if (activity.assignmentId) {
        const linkedAssignment = await this.collections.forCollection<LearningAssignmentDocument>("learning_assignments").findOne({ _id: activity.assignmentId, courseOfferingId: activity.courseOfferingId, status: "published" }, session);
        if (!linkedAssignment) throw new ConflictException("Linked assignment is no longer published.");
      }
      if (activity.status !== "draft") throw new ConflictException("Only draft activities can be published.");
      const now = new Date();
      const result = await this.activities.updateOne({ _id: activityId, status: "draft", updatedAt: activity.updatedAt },
        { $set: { status: "published", updatedBy: context.subjectId, updatedAt: now } }, session);
      if (!result.matchedCount) throw new ConflictException("Activity changed concurrently; reload and retry.");
      await this.outbox.append({ eventType: "learning.activity.published", schemaVersion: 1,
        aggregateType: "learning-activity", aggregateId: activityId,
        payload: { actorSubjectId: context.subjectId } }, session);
      return this.projection({ ...activity, status: "published", updatedBy: context.subjectId, updatedAt: now });
    });
  }
  async archive(activityId: string) {
    this.assertId(activityId);
    return this.mongo.withTransaction(async session => {
      const activity = await this.activities.findOne({ _id: activityId }, session);
      if (!activity) throw new NotFoundException("Learning activity was not found.");
      const context = this.assertOwner(activity, "learning.activity.manage");
      if (activity.status === "archived") return this.projection(activity);
      const now = new Date();
      const result = await this.activities.updateOne({ _id: activityId, updatedAt: activity.updatedAt },
        { $set: { status: "archived", updatedBy: context.subjectId, updatedAt: now } }, session);
      if (!result.matchedCount) throw new ConflictException("Activity changed concurrently; reload and retry.");
      await this.outbox.append({ eventType: "learning.activity.archived", schemaVersion: 1,
        aggregateType: "learning-activity", aggregateId: activityId,
        payload: { actorSubjectId: context.subjectId } }, session);
      return this.projection({ ...activity, status: "archived", updatedBy: context.subjectId, updatedAt: now });
    });
  }
  private async student(session: import("mongodb").ClientSession) {
    const context = this.tenant.require();
    const membership = await this.memberships.findOne({ subjectId: context.subjectId, status: "active" }, session);
    if (!membership || membership.tenantId !== context.tenantId || !Array.isArray(membership.roles) || !membership.roles.includes("student")) throw new ForbiddenException("An active student tenant membership is required.");
    const links = await this.links.find({ subjectId: context.subjectId, status: "ACTIVE" }, session).limit(2).toArray();
    if (links.length !== 1 || links[0].subjectId !== context.subjectId || links[0].tenantId !== context.tenantId ||
        !ID.test(links[0].studentResourceId) || !ID.test(links[0].linkedBy) || !(links[0].linkedAt instanceof Date) ||
        !Number.isFinite(links[0].linkedAt.getTime())) throw new ForbiddenException("Exactly one valid active student identity link is required.");
    const student = await this.resources.findOne({ resourceType: "student", resourceId: links[0].studentResourceId, status: "active" }, session);
    if (!student) throw new NotFoundException("The linked active student record was not found.");
    return student;
  }
  async listMine() {
    const context = this.tenant.require();
    return this.mongo.withTransaction(async session => {
      const student = await this.student(session);
      this.auth.assertCurrentAllowed({ type: "student", id: student.resourceId, tenantId: context.tenantId, attributes: { status: student.status } },
        "learning.activity.self.read", { requiredPermissions: ["learning.activity.self.read"], conditions: [{ path: "resource.attributes.status", operator: "equals", value: "active" }] });
      const enrolments = await this.resources.find({ resourceType: "enrollment", studentResourceId: student.resourceId, status: "active" }, session).limit(200).toArray();
      const offeringIds = [...new Set(enrolments.map(row => row.parentResourceId).filter((id): id is string => typeof id === "string"))];
      if (!offeringIds.length) return { items: [], limit: 200 };
      const offerings = await this.resources.find({ resourceType: "course_offering", resourceId: { $in: offeringIds }, status: "active" }, session).limit(200).toArray();
      const activeIds = offerings.map(row => row.resourceId);
      const activities = await this.activities.find({ courseOfferingId: { $in: activeIds }, status: "published" }, session).sort({ opensAt: 1, _id: 1 }).limit(200).toArray();
      const now = new Date();
      const available = activities.filter(item => (!item.opensAt || item.opensAt <= now) && (!item.closesAt || item.closesAt > now));
      const acknowledgements = await this.completions.find({
        studentResourceId: student.resourceId, activityId: { $in: available.map(row => row._id) }
      }, session).limit(200).toArray();
      const submissions = await this.collections.forCollection<{tenantId:string;_id:string;assignmentId:string;studentResourceId:string;status:string}>("learning_submissions")
        .find({ studentResourceId: student.resourceId, assignmentId: { $in: available.map(row => row.assignmentId).filter((id): id is string => !!id) }, status: { $in: ["submitted", "reviewed"] } }, session).limit(200).toArray();
      const done = new Set(acknowledgements.map(row => row.activityId));
      const submitted = new Set(submissions.map(row => row.assignmentId));
      return { items: available.map(item => ({ ...this.projection(item),
        completionState: item.completionMode === "none" ? "not_required" :
          item.completionMode === "acknowledge" ? (done.has(item._id) ? "completed" : "not_started") :
          (item.assignmentId && submitted.has(item.assignmentId) ? "completed" : "not_started")
      })), limit: 200 };
    });
  }
  async complete(activityId: string) {
    this.assertId(activityId);
    const context = this.tenant.require();
    return this.mongo.withTransaction(async session => {
      const student = await this.student(session);
      this.auth.assertCurrentAllowed({ type: "student", id: student.resourceId, tenantId: context.tenantId, attributes: { status: student.status } },
        "learning.activity.self.complete", { requiredPermissions: ["learning.activity.self.complete"], conditions: [{ path: "resource.attributes.status", operator: "equals", value: "active" }] });
      const activity = await this.activities.findOne({ _id: activityId, status: "published" }, session);
      if (!activity) throw new NotFoundException("Published learning activity was not found.");
      await this.activeOffering(activity.courseOfferingId, session);
      const enrolled = await this.resources.findOne({ resourceType: "enrollment", studentResourceId: student.resourceId, parentResourceId: activity.courseOfferingId, status: "active" }, session);
      if (!enrolled) throw new ForbiddenException("An active enrollment in the activity course offering is required.");
      const now = new Date();
      if ((activity.opensAt && activity.opensAt > now) || (activity.closesAt && activity.closesAt <= now)) throw new ConflictException("This activity is outside its availability window.");
      if (activity.completionMode !== "acknowledge") throw new ConflictException("This activity does not use learner acknowledgement completion.");
      const existing = await this.completions.findOne({ activityId, studentResourceId: student.resourceId }, session);
      if (existing) return { activityId, completionState: "completed", completedAt: existing.completedAt };
      const completion: LearningActivityCompletionDocument = {
        _id: randomUUID(), tenantId: context.tenantId, activityId, courseOfferingId: activity.courseOfferingId,
        studentResourceId: student.resourceId, completedAt: now, completedBy: context.subjectId
      };
      try { await this.completions.insertOne(completion, session); }
      catch (error) {
        if (error && typeof error === "object" && "code" in error && error.code === 11000) throw new ConflictException("Activity completion was recorded concurrently.");
        throw error;
      }
      await this.outbox.append({ eventType: "learning.activity.completed", schemaVersion: 1,
        aggregateType: "learning-activity", aggregateId: activityId,
        payload: { studentResourceId: student.resourceId, actorSubjectId: context.subjectId } }, session);
      return { activityId, completionState: "completed", completedAt: now };
    });
  }
  private projection(item: LearningActivityDocument) {
    return { _id: item._id, courseOfferingId: item.courseOfferingId, activityType: item.activityType,
      title: item.title, instructions: item.instructions, contentId: item.contentId ?? null,
      assignmentId: item.assignmentId ?? null, completionMode: item.completionMode,
      opensAt: item.opensAt ?? null, closesAt: item.closesAt ?? null, status: item.status,
      createdAt: item.createdAt, updatedAt: item.updatedAt };
  }
}
