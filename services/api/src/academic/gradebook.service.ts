import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { ClientSession } from "mongodb";
import { AuthorizationService } from "../authorization/authorization.service";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollection } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { AcademicCourseOfferingReference, CreateGradeAssessmentInput, GradeAssessmentDocument } from "./gradebook.types";

const MAX_ASSESSMENTS = 100;
const WEIGHT_TOLERANCE = 0.000001;
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const ISO_DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|[+-]\d{2}:\d{2})$/;

function parseAssessmentDueAt(value: unknown): Date {
  if (typeof value !== "string") throw new BadRequestException("Assessment dueAt must be an ISO date-time.");
  const match = ISO_DATE_TIME.exec(value);
  if (!match) throw new BadRequestException("Assessment dueAt must be an ISO date-time.");
  const [, yearText, monthText, dayText, hourText, minuteText, secondText, , zone] = match;
  const year = Number(yearText), month = Number(monthText), day = Number(dayText);
  const hour = Number(hourText), minute = Number(minuteText), second = Number(secondText);
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  if (!daysInMonth || day < 1 || day > daysInMonth || hour > 23 || minute > 59 || second > 59) {
    throw new BadRequestException("Assessment dueAt must be a real calendar date and time.");
  }
  if (zone !== "Z") {
    const offsetHours = Number(zone.slice(1, 3)), offsetMinutes = Number(zone.slice(4, 6));
    if (offsetHours > 14 || offsetMinutes > 59 || (offsetHours === 14 && offsetMinutes !== 0)) {
      throw new BadRequestException("Assessment dueAt must use a valid ISO timezone offset.");
    }
  }
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) throw new BadRequestException("Assessment dueAt must be a valid ISO date-time.");
  return new Date(timestamp);
}


@Injectable()
export class GradebookService {
  constructor(
    private readonly mongo: MongoService,
    private readonly tenantContext: TenantContextService,
    private readonly authorization: AuthorizationService,
    private readonly outbox: OutboxWriter,
    private readonly collections: TenantMongoCollectionFactory
  ) {}

  private get offerings(): TenantMongoCollection<AcademicCourseOfferingReference> {
    return this.collections.forCollection<AcademicCourseOfferingReference>("academic_course_offerings");
  }

  private get assessments(): TenantMongoCollection<GradeAssessmentDocument> {
    return this.collections.forCollection<GradeAssessmentDocument>("academic_grade_assessments");
  }

  private async assertOfferingAccess(courseOfferingId: string, permission: string, session?: ClientSession): Promise<AcademicCourseOfferingReference> {
    if (!IDENTIFIER.test(courseOfferingId)) throw new BadRequestException("A valid course offering identifier is required.");
    const context = this.tenantContext.require();
    const offering = await this.offerings.findOne({ _id: courseOfferingId, status: "active" }, session);
    if (!offering) throw new NotFoundException("An active course offering was not found in this tenant.");
    this.authorization.assertCurrentAllowed(
      { type: "course-offering", id: offering._id, tenantId: offering.tenantId, attributes: { status: offering.status } },
      permission,
      {
        requiredPermissions: [permission],
        conditions: [{ path: "resource.attributes.status", operator: "equals", value: "active" }]
      }
    );
    if (session) {
      // Write the same offering document so concurrent closure/cancellation conflicts with this Gradebook transaction.
      const guard = await this.offerings.updateOne(
        { _id: offering._id, status: "active" },
        { $inc: { gradebookGuardRevision: 1 } },
        session
      );
      if (guard.modifiedCount !== 1) throw new ConflictException("The course offering changed state; reload and retry.");
    }
    return offering;
  }

  async listAssessments(courseOfferingId: string): Promise<{ items: GradeAssessmentDocument[]; limit: number }> {
    await this.assertOfferingAccess(courseOfferingId, "academic.gradebook.read");
    const items = await this.assessments.find({ courseOfferingId }).sort({ createdAt: -1, _id: 1 }).limit(MAX_ASSESSMENTS).toArray();
    return { items, limit: MAX_ASSESSMENTS };
  }

  async createAssessment(courseOfferingId: string, input: CreateGradeAssessmentInput): Promise<GradeAssessmentDocument> {
    await this.assertOfferingAccess(courseOfferingId, "academic.gradebook.assessment.create");
    const name = typeof input?.name === "string" ? input.name.trim() : "";
    const description = input?.description === undefined ? undefined :
      typeof input.description === "string" ? input.description.trim() : null;
    const maxScore = input?.maxScore;
    const weight = input?.weightPercentage;
    if (!name || name.length > 160 || description === null || (description && description.length > 2000) ||
        typeof maxScore !== "number" || !Number.isFinite(maxScore) || maxScore <= 0 ||
        typeof weight !== "number" || !Number.isFinite(weight) || weight < 0 || weight > 100) {
      throw new BadRequestException("Assessment name, positive maximum score and a weight from 0 to 100 are required.");
    }

    const dueAt = input.dueAt === undefined ? undefined : parseAssessmentDueAt(input.dueAt);

    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async (session) => {
      await this.assertOfferingAccess(courseOfferingId, "academic.gradebook.assessment.create", session);
      const existing = await this.assessments.find({ courseOfferingId }, session).limit(MAX_ASSESSMENTS + 1).toArray();
      if (existing.some(item => item.status !== "draft")) {
        throw new ConflictException("Assessment definitions are locked after an assessment has been opened.");
      }
      if (existing.length >= MAX_ASSESSMENTS) throw new ConflictException("The course offering has reached its assessment limit.");
      const totalWeight = existing.reduce((sum, item) => sum + item.weightPercentage, weight);
      if (totalWeight > 100 + WEIGHT_TOLERANCE) {
        throw new BadRequestException("Assessment weights for a course offering cannot exceed 100 percent.");
      }

      const now = new Date();
      const assessment: GradeAssessmentDocument = {
        _id: randomUUID(),
        tenantId: context.tenantId,
        courseOfferingId,
        name,
        ...(description ? { description } : {}),
        maxScore,
        weightPercentage: weight,
        ...(dueAt ? { dueAt } : {}),
        status: "draft",
        createdBy: context.subjectId,
        updatedBy: context.subjectId,
        createdAt: now,
        updatedAt: now
      };
      await this.assessments.insertOne(assessment, session);
      await this.outbox.append({
        eventType: "academic.gradebook.assessment.created",
        schemaVersion: 1,
        aggregateType: "grade-assessment",
        aggregateId: assessment._id,
        payload: { assessmentId: assessment._id, courseOfferingId, weightPercentage: weight }
      }, session);
      return assessment;
    });
  }

  async openAssessment(courseOfferingId: string, assessmentId: string): Promise<{ assessmentId: string; status: "open" }> {
    await this.assertOfferingAccess(courseOfferingId, "academic.gradebook.assessment.open");
    if (!IDENTIFIER.test(assessmentId)) throw new BadRequestException("A valid assessment identifier is required.");
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async (session) => {
      await this.assertOfferingAccess(courseOfferingId, "academic.gradebook.assessment.open", session);
      const assessment = await this.assessments.findOne({ _id: assessmentId, courseOfferingId }, session);
      if (!assessment) throw new NotFoundException("Assessment was not found.");
      if (assessment.status !== "draft") throw new ConflictException("Only draft assessments can be opened.");

      const all = await this.assessments.find({ courseOfferingId }, session).limit(MAX_ASSESSMENTS + 1).toArray();
      const totalWeight = all.reduce((sum, item) => sum + item.weightPercentage, 0);
      if (Math.abs(totalWeight - 100) > WEIGHT_TOLERANCE) {
        throw new ConflictException("Assessment weights must total exactly 100 percent before opening.");
      }

      const now = new Date(Math.max(Date.now(), assessment.updatedAt.getTime() + 1));
      const result = await this.assessments.updateOne(
        { _id: assessmentId, courseOfferingId, status: "draft", updatedAt: assessment.updatedAt },
        { $set: { status: "open", updatedAt: now, updatedBy: context.subjectId } },
        session
      );
      if (result.modifiedCount !== 1) throw new ConflictException("Assessment changed concurrently; reload and retry.");

      await this.outbox.append({
        eventType: "academic.gradebook.assessment.opened",
        schemaVersion: 1,
        aggregateType: "grade-assessment",
        aggregateId: assessmentId,
        payload: { assessmentId, courseOfferingId }
      }, session);
      return { assessmentId, status: "open" };
    });
  }
}
