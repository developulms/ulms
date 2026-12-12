import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { ClientSession } from "mongodb";
import { AuthorizationService } from "../authorization/authorization.service";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollection } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { AcademicCourseOfferingReference, CreateGradeAssessmentInput, CreateGradebookGradingSchemeInput, GradeAssessmentDocument, GradeAssessmentEntryDocument, GradeAssessmentModerationRecord, GradebookGradingBand, GradebookGradingSchemeDocument, ModerateGradeAssessmentInput, ReopenGradeAssessmentInput, RetireGradebookGradingSchemeInput, SaveDraftGradeScoreInput } from "./gradebook.types";
import type { InstitutionalResourceDocument } from "./institutional-resource.service";

const MAX_ASSESSMENTS = 100;
const MAX_ROSTER_ENROLLMENTS = 200;
const WEIGHT_TOLERANCE = 0.000001;
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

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

  private get scoreEntries(): TenantMongoCollection<GradeAssessmentEntryDocument> {
    return this.collections.forCollection<GradeAssessmentEntryDocument>("academic_grade_assessment_entries");
  }

  private get institutionalResources(): TenantMongoCollection<InstitutionalResourceDocument> {
    return this.collections.forCollection<InstitutionalResourceDocument>("tenant_resource_registry");
  }

  private get gradingSchemes(): TenantMongoCollection<GradebookGradingSchemeDocument> {\n    return this.collections.forCollection<GradebookGradingSchemeDocument>("academic_gradebook_grading_schemes");\n  }\n\n  private get moderationHistory(): TenantMongoCollection<GradeAssessmentModerationRecord> {
    return this.collections.forCollection<GradeAssessmentModerationRecord>("academic_grade_assessment_moderation_history");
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

  async listActiveOfferings(): Promise<{ items: Array<{ courseOfferingId: string; code?: string; title?: string }>; limit: number }> {
    const rows = await this.offerings.find({ status: "active" }).sort({ title: 1, _id: 1 }).limit(100).toArray();
    return {
      items: rows.map(row => ({
        courseOfferingId: row._id,
        ...(typeof row.code === "string" && row.code.trim() ? { code: row.code.trim() } : {}),
        ...(typeof row.title === "string" && row.title.trim() ? { title: row.title.trim() } : {})
      })),
      limit: 100
    };
  }

  async listEnrollments(courseOfferingId: string): Promise<{ items: Array<{ enrollmentId: string }>; limit: number }> {
    const permission = "academic.gradebook.roster.read";
    await this.assertOfferingAccess(courseOfferingId, permission);
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async (session) => {
      await this.assertOfferingAccess(courseOfferingId, permission, session);
      const rows = await this.institutionalResources.find({
        resourceType: "enrollment",
        status: "active",
        parentResourceType: "course_offering",
        parentResourceId: courseOfferingId
      }, session).sort({ resourceId: 1, _id: 1 }).limit(MAX_ROSTER_ENROLLMENTS + 1).toArray();
      if (rows.length > MAX_ROSTER_ENROLLMENTS) {
        throw new ConflictException("The course roster exceeds the supported 200-enrollment page; no partial roster was returned.");
      }
      await this.outbox.append({
        eventType: "academic.gradebook.roster.read",
        schemaVersion: 1,
        aggregateType: "course-offering",
        aggregateId: courseOfferingId,
        payload: {
          courseOfferingId,
          enrollmentCount: rows.length,
          actorSubjectId: context.subjectId
        }
      }, session);
      return {
        items: rows.map(row => ({ enrollmentId: row.resourceId })),
        limit: MAX_ROSTER_ENROLLMENTS
      };
    });
  }

  async listEnrollmentIdentities(courseOfferingId: string): Promise<{
    items: Array<{ enrollmentId: string; student: { studentResourceId: string; displayName: string } | null }>;
    limit: number;
  }> {
    const permission = "academic.gradebook.identity.read";
    await this.assertOfferingAccess(courseOfferingId, permission);
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async (session) => {
      await this.assertOfferingAccess(courseOfferingId, permission, session);
      const enrollments = await this.institutionalResources.find({
        resourceType: "enrollment",
        status: "active",
        parentResourceType: "course_offering",
        parentResourceId: courseOfferingId
      }, session).sort({ resourceId: 1, _id: 1 }).limit(MAX_ROSTER_ENROLLMENTS + 1).toArray();
      if (enrollments.length > MAX_ROSTER_ENROLLMENTS) {
        throw new ConflictException("The course roster exceeds the supported 200-enrollment page; no identity projection was returned.");
      }
      const linkedIds = [...new Set(enrollments
        .map(row => row.studentResourceId)
        .filter((value): value is string => typeof value === "string"))];
      const students = linkedIds.length
        ? await this.institutionalResources.find({
            resourceType: "student",
            status: "active",
            resourceId: { $in: linkedIds }
          }, session).toArray()
        : [];
      const byId = new Map(students.map(student => [student.resourceId, student]));
      if (linkedIds.some(id => !byId.has(id))) {
        throw new ConflictException("An enrollment identity link no longer resolves to an active student resource; no partial identity projection was returned.");
      }
      await this.outbox.append({
        eventType: "academic.gradebook.student-identities.read",
        schemaVersion: 1,
        aggregateType: "course-offering",
        aggregateId: courseOfferingId,
        payload: {
          courseOfferingId,
          enrollmentCount: enrollments.length,
          linkedIdentityCount: linkedIds.length,
          actorSubjectId: context.subjectId
        }
      }, session);
      return {
        items: enrollments.map(enrollment => {
          const student = enrollment.studentResourceId ? byId.get(enrollment.studentResourceId) : undefined;
          return {
            enrollmentId: enrollment.resourceId,
            student: student ? {
              studentResourceId: student.resourceId,
              displayName: student.displayName
            } : null
          };
        }),
        limit: MAX_ROSTER_ENROLLMENTS
      };
    });
  }

  private assertGradebookIdentifier(value: string, label: string): void {
    if (!IDENTIFIER.test(value)) throw new BadRequestException(`A valid ${label} is required.`);
  }

  private safeScoreEntry(entry: GradeAssessmentEntryDocument) {
    return {
      entryId: entry._id,
      courseOfferingId: entry.courseOfferingId,
      assessmentId: entry.assessmentId,
      enrollmentId: entry.enrollmentId,
      score: entry.score,
      status: entry.status,
      revision: entry.revision,
      updatedAt: entry.updatedAt
    };
  }

  async listAssessmentEntries(courseOfferingId: string, assessmentId: string): Promise<{
    courseOfferingId: string;
    assessmentId: string;
    maxScore: number;
    items: Array<{ enrollmentId: string; score: number | null; revision: number; status: "empty" | "draft"; updatedAt?: Date }>;
    limit: number;
  }> {
    const permission = "academic.gradebook.score.read";
    await this.assertOfferingAccess(courseOfferingId, permission);
    this.assertGradebookIdentifier(assessmentId, "assessment identifier");
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async (session) => {
      await this.assertOfferingAccess(courseOfferingId, permission, session);
      const assessment = await this.assessments.findOne({ _id: assessmentId, courseOfferingId }, session);
      if (!assessment) throw new NotFoundException("Assessment was not found.");
      if (assessment.status !== "open") {
        throw new ConflictException("Draft score entry is available only while the assessment is open.");
      }
      const enrollments = await this.institutionalResources.find({
        resourceType: "enrollment",
        status: "active",
        parentResourceType: "course_offering",
        parentResourceId: courseOfferingId
      }, session).sort({ resourceId: 1, _id: 1 }).limit(MAX_ROSTER_ENROLLMENTS + 1).toArray();
      if (enrollments.length > MAX_ROSTER_ENROLLMENTS) {
        throw new ConflictException("The course roster exceeds the supported 200-enrollment score-entry page.");
      }
      const enrollmentIds = enrollments.map(enrollment => enrollment.resourceId);
      const entries = enrollmentIds.length
        ? await this.scoreEntries.find({
            assessmentId,
            courseOfferingId,
            enrollmentId: { $in: enrollmentIds }
          }, session).toArray()
        : [];
      const byEnrollment = new Map(entries.map(entry => [entry.enrollmentId, entry]));
      await this.outbox.append({
        eventType: "academic.gradebook.scores.read",
        schemaVersion: 1,
        aggregateType: "grade-assessment",
        aggregateId: assessmentId,
        payload: {
          courseOfferingId,
          assessmentId,
          enrollmentCount: enrollments.length,
          savedEntryCount: entries.length,
          actorSubjectId: context.subjectId
        }
      }, session);
      return {
        courseOfferingId,
        assessmentId,
        maxScore: assessment.maxScore,
        items: enrollments.map(enrollment => {
          const entry = byEnrollment.get(enrollment.resourceId);
          return entry
            ? { enrollmentId: enrollment.resourceId, score: entry.score, revision: entry.revision, status: "draft" as const, updatedAt: entry.updatedAt }
            : { enrollmentId: enrollment.resourceId, score: null, revision: 0, status: "empty" as const };
        }),
        limit: MAX_ROSTER_ENROLLMENTS
      };
    });
  }

  async saveDraftScore(
    courseOfferingId: string,
    assessmentId: string,
    enrollmentId: string,
    input: SaveDraftGradeScoreInput
  ) {
    const permission = "academic.gradebook.score.write";
    await this.assertOfferingAccess(courseOfferingId, permission);
    this.assertGradebookIdentifier(assessmentId, "assessment identifier");
    this.assertGradebookIdentifier(enrollmentId, "enrollment identifier");
    const score = input?.score;
    const expectedRevision = input?.expectedRevision;
    if (typeof score !== "number" || !Number.isFinite(score) || score < 0) {
      throw new BadRequestException("Score must be a finite number greater than or equal to zero.");
    }
    if (typeof expectedRevision !== "number" || !Number.isSafeInteger(expectedRevision) ||
        expectedRevision < 0 || expectedRevision > 2_147_483_647) {
      throw new BadRequestException("A valid non-negative expected score revision is required.");
    }
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async (session) => {
      await this.assertOfferingAccess(courseOfferingId, permission, session);
      const assessment = await this.assessments.findOne({ _id: assessmentId, courseOfferingId }, session);
      if (!assessment) throw new NotFoundException("Assessment was not found.");
      if (assessment.status !== "open") {
        throw new ConflictException("Scores can be saved only while the assessment is open.");
      }
      if (score > assessment.maxScore) {
        throw new BadRequestException(`Score cannot exceed the assessment maximum of ${assessment.maxScore}.`);
      }
      const enrollment = await this.institutionalResources.findOne({
        resourceType: "enrollment",
        resourceId: enrollmentId,
        status: "active",
        parentResourceType: "course_offering",
        parentResourceId: courseOfferingId
      }, session);
      if (!enrollment) throw new NotFoundException("An active enrollment was not found in this course offering and tenant.");

      // The parent assessment write serializes score saves with any future OPEN -> SUBMITTED transition.
      const guarded = await this.assessments.updateOne(
        { _id: assessmentId, courseOfferingId, status: "open" },
        { $inc: { scoreWriteGuardRevision: 1 } },
        session
      );
      if (guarded.modifiedCount !== 1) {
        throw new ConflictException("The assessment changed state; reload before saving the score.");
      }

      const existing = await this.scoreEntries.findOne({ assessmentId, courseOfferingId, enrollmentId }, session);
      const now = new Date();
      let saved: GradeAssessmentEntryDocument;
      if (!existing) {
        if (expectedRevision !== 0) {
          throw new ConflictException("The score entry changed; refresh the register and retry.");
        }
        saved = {
          _id: randomUUID(),
          tenantId: context.tenantId,
          courseOfferingId,
          assessmentId,
          enrollmentId,
          score,
          status: "draft",
          revision: 1,
          createdBy: context.subjectId,
          updatedBy: context.subjectId,
          createdAt: now,
          updatedAt: now
        };
        try {
          await this.scoreEntries.insertOne(saved, session);
        } catch (error) {
          if ((error as { code?: number }).code === 11000) {
            throw new ConflictException("A score was saved concurrently; refresh the register before retrying.");
          }
          throw error;
        }
      } else {
        if (existing.status !== "draft" || existing.revision !== expectedRevision) {
          throw new ConflictException("The score entry changed since it was loaded; refresh the register before retrying.");
        }
        const updated = await this.scoreEntries.updateOne(
          { _id: existing._id, assessmentId, courseOfferingId, enrollmentId, status: "draft", revision: expectedRevision },
          { $set: { score, updatedBy: context.subjectId, updatedAt: now }, $inc: { revision: 1 } },
          session
        );
        if (updated.modifiedCount !== 1) {
          throw new ConflictException("The score entry changed concurrently; refresh the register before retrying.");
        }
        saved = { ...existing, score, updatedBy: context.subjectId, updatedAt: now, revision: existing.revision + 1 };
      }

      await this.outbox.append({
        eventType: "academic.gradebook.score.draft.saved",
        schemaVersion: 1,
        aggregateType: "grade-assessment-entry",
        aggregateId: saved._id,
        payload: {
          courseOfferingId,
          assessmentId,
          enrollmentId,
          revision: saved.revision,
          actorSubjectId: context.subjectId
        }
      }, session);
      return this.safeScoreEntry(saved);
    });
  }

  async submitAssessment(courseOfferingId: string, assessmentId: string): Promise<{ assessmentId: string; status: "submitted"; submittedCount: number; submittedAt: Date }> {
    const permission = "academic.gradebook.assessment.submit";
    await this.assertOfferingAccess(courseOfferingId, permission);
    this.assertGradebookIdentifier(assessmentId, "assessment identifier");
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async (session) => {
      await this.assertOfferingAccess(courseOfferingId, permission, session);
      const assessment = await this.assessments.findOne({ _id: assessmentId, courseOfferingId }, session);
      if (!assessment) throw new NotFoundException("Assessment was not found.");
      if (assessment.status !== "open") throw new ConflictException("Only open assessments can be submitted for moderation.");

      const enrollments = await this.institutionalResources.find({
        resourceType: "enrollment",
        status: "active",
        parentResourceType: "course_offering",
        parentResourceId: courseOfferingId
      }, session).sort({ resourceId: 1, _id: 1 }).limit(MAX_ROSTER_ENROLLMENTS + 1).toArray();
      if (enrollments.length === 0) throw new ConflictException("An assessment cannot be submitted without active enrollments.");
      if (enrollments.length > MAX_ROSTER_ENROLLMENTS) {
        throw new ConflictException("The course roster exceeds the supported 200-enrollment submission bound; no partial submission was made.");
      }

      const enrollmentIds = enrollments.map(enrollment => enrollment.resourceId);
      const entries = await this.scoreEntries.find({
        assessmentId,
        courseOfferingId,
        enrollmentId: { $in: enrollmentIds }
      }, session).toArray();
      const byEnrollment = new Map(entries.map(entry => [entry.enrollmentId, entry]));
      const incomplete = enrollments.some(enrollment => {
        const entry = byEnrollment.get(enrollment.resourceId);
        return !entry || entry.status !== "draft" || !Number.isFinite(entry.score) ||
          entry.score < 0 || entry.score > assessment.maxScore;
      });
      if (entries.length !== enrollments.length || incomplete) {
        throw new ConflictException("Every active enrollment must have one valid saved draft score before submission.");
      }

      // Score saves update this same assessment document in their transaction. This guarded
      // transition serializes submission against concurrent draft-score writes.
      const now = new Date(Math.max(Date.now(), assessment.updatedAt.getTime() + 1));
      const updated = await this.assessments.updateOne(
        { _id: assessmentId, courseOfferingId, status: "open", updatedAt: assessment.updatedAt },
        {
          $set: {
            status: "submitted",
            submittedBy: context.subjectId,
            submittedAt: now,
            updatedBy: context.subjectId,
            updatedAt: now
          },
          $inc: { scoreWriteGuardRevision: 1 }
        },
        session
      );
      if (updated.modifiedCount !== 1) {
        throw new ConflictException("The assessment or its score register changed concurrently; refresh and retry.");
      }

      await this.outbox.append({
        eventType: "academic.gradebook.assessment.submitted",
        schemaVersion: 1,
        aggregateType: "grade-assessment",
        aggregateId: assessmentId,
        payload: {
          assessmentId,
          courseOfferingId,
          submittedCount: enrollments.length,
          actorSubjectId: context.subjectId
        }
      }, session);
      return { assessmentId, status: "submitted", submittedCount: enrollments.length, submittedAt: now };
    });
  }

  async moderateAssessment(
    courseOfferingId: string,
    assessmentId: string,
    input: ModerateGradeAssessmentInput
  ): Promise<{ assessmentId: string; status: "approved" | "rejected"; moderatedAt: Date }> {
    const permission = "academic.gradebook.assessment.moderate";
    await this.assertOfferingAccess(courseOfferingId, permission);
    this.assertGradebookIdentifier(assessmentId, "assessment identifier");
    const context = this.tenantContext.require();
    if (input.decision !== "approve" && input.decision !== "return") {
      throw new BadRequestException("A moderation decision of approve or return is required.");
    }
    const note = typeof input.note === "string" ? input.note.trim() : "";
    if (input.decision === "return" && (note.length < 10 || note.length > 2000)) {
      throw new BadRequestException("A return reason between 10 and 2000 characters is required.");
    }
    if (input.decision === "approve" && note.length > 2000) {
      throw new BadRequestException("The moderation note must not exceed 2000 characters.");
    }
    if (typeof input.expectedUpdatedAt !== "string" || !Number.isFinite(Date.parse(input.expectedUpdatedAt))) {
      throw new BadRequestException("The current assessment updatedAt value is required.");
    }
    const expectedUpdatedAt = new Date(input.expectedUpdatedAt);
    return this.mongo.withTransaction(async (session) => {
      await this.assertOfferingAccess(courseOfferingId, permission, session);
      const assessment = await this.assessments.findOne({ _id: assessmentId, courseOfferingId }, session);
      if (!assessment) throw new NotFoundException("Assessment was not found.");
      if (assessment.status !== "submitted") throw new ConflictException("Only submitted assessments can be moderated.");
      const submitterId = assessment.submittedBy;
      if (!submitterId) throw new ConflictException("The submitted assessment has no recorded submitter.");
      if (submitterId === context.subjectId) {
        throw new ConflictException("The assessment submitter cannot moderate their own submission.");
      }
      if (assessment.updatedAt.getTime() !== expectedUpdatedAt.getTime()) {
        throw new ConflictException("The assessment changed after it was loaded; refresh before moderating.");
      }
      const now = new Date(Math.max(Date.now(), assessment.updatedAt.getTime() + 1));
      const nextStatus = input.decision === "approve" ? "approved" : "rejected";
      const result = await this.assessments.updateOne(
        { _id: assessmentId, courseOfferingId, status: "submitted", updatedAt: assessment.updatedAt },
        {
          $set: {
            status: nextStatus,
            moderatedBy: context.subjectId,
            moderatedAt: now,
            ...(note ? { moderationNote: note } : {}),
            updatedBy: context.subjectId,
            updatedAt: now
          },
          $inc: { scoreWriteGuardRevision: 1 }
        },
        session
      );
      if (result.modifiedCount !== 1) {
        throw new ConflictException("The assessment changed concurrently; refresh and retry.");
      }
      await this.moderationHistory.insertOne({
        _id: randomUUID(),
        courseOfferingId,
        assessmentId,
        decision: input.decision === "approve" ? "approved" : "returned",
        fromStatus: "submitted",
        toStatus: nextStatus,
        tenantId: context.tenantId,
        actorSubjectId: context.subjectId,
        submittedBy: submitterId,
        ...(note ? { note } : {}),
        createdAt: now
      }, session);
      await this.outbox.append({
        eventType: input.decision === "approve"
          ? "academic.gradebook.assessment.moderation.approved"
          : "academic.gradebook.assessment.moderation.returned",
        schemaVersion: 1,
        aggregateType: "grade-assessment",
        aggregateId: assessmentId,
        payload: {
          assessmentId,
          courseOfferingId,
          decision: input.decision,
          fromStatus: "submitted",
          toStatus: nextStatus,
          actorSubjectId: context.subjectId,
          submittedBy: submitterId
        }
      }, session);
      return { assessmentId, status: nextStatus, moderatedAt: now };
    });
  }

  async reopenRejectedAssessment(
    courseOfferingId: string,
    assessmentId: string,
    input: ReopenGradeAssessmentInput
  ): Promise<{ assessmentId: string; status: "open"; reopenedAt: Date }> {
    const permission = "academic.gradebook.assessment.reopen";
    await this.assertOfferingAccess(courseOfferingId, permission);
    this.assertGradebookIdentifier(assessmentId, "assessment identifier");
    const context = this.tenantContext.require();
    const reason = typeof input.reason === "string" ? input.reason.trim() : "";
    if (reason.length < 10 || reason.length > 2000) {
      throw new BadRequestException("A reopening reason between 10 and 2000 characters is required.");
    }
    if (typeof input.expectedUpdatedAt !== "string" || !Number.isFinite(Date.parse(input.expectedUpdatedAt))) {
      throw new BadRequestException("The current assessment updatedAt value is required.");
    }
    const expectedUpdatedAt = new Date(input.expectedUpdatedAt);
    return this.mongo.withTransaction(async (session) => {
      await this.assertOfferingAccess(courseOfferingId, permission, session);
      const assessment = await this.assessments.findOne({ _id: assessmentId, courseOfferingId }, session);
      if (!assessment) throw new NotFoundException("Assessment was not found.");
      if (assessment.status !== "rejected") throw new ConflictException("Only returned assessments can be reopened.");
      const submitterId = assessment.submittedBy;
      if (!submitterId || submitterId !== context.subjectId) {
        throw new ConflictException("Only the original assessment submitter may reopen returned work.");
      }
      if (assessment.updatedAt.getTime() !== expectedUpdatedAt.getTime()) {
        throw new ConflictException("The assessment changed after it was loaded; refresh before reopening.");
      }
      const now = new Date(Math.max(Date.now(), assessment.updatedAt.getTime() + 1));
      const updated = await this.assessments.updateOne(
        { _id: assessmentId, courseOfferingId, status: "rejected", updatedAt: assessment.updatedAt },
        {
          $set: { status: "open", updatedBy: context.subjectId, updatedAt: now },
          $unset: { submittedBy: "", submittedAt: "", moderatedBy: "", moderatedAt: "", moderationNote: "" },
          $inc: { scoreWriteGuardRevision: 1 }
        },
        session
      );
      if (updated.modifiedCount !== 1) throw new ConflictException("The assessment changed concurrently; refresh and retry.");
      await this.moderationHistory.insertOne({
        _id: randomUUID(),
        courseOfferingId,
        assessmentId,
        decision: "reopened",
        fromStatus: "rejected",
        toStatus: "open",
        tenantId: context.tenantId,
        actorSubjectId: context.subjectId,
        submittedBy: submitterId,
        note: reason,
        createdAt: now
      }, session);
      await this.outbox.append({
        eventType: "academic.gradebook.assessment.reopened",
        schemaVersion: 1,
        aggregateType: "grade-assessment",
        aggregateId: assessmentId,
        payload: { assessmentId, courseOfferingId, actorSubjectId: context.subjectId, reason }
      }, session);
      return { assessmentId, status: "open", reopenedAt: now };
    });
  }

  async publishAssessment(courseOfferingId: string, assessmentId: string): Promise<{ assessmentId: string; status: "published"; publishedAt: Date }> {
    const permission = "academic.gradebook.results.publish";
    this.assertGradebookIdentifier(courseOfferingId, "course offering identifier");
    this.assertGradebookIdentifier(assessmentId, "assessment identifier");
    const context = this.tenantContext.require();
    this.authorization.assertCurrentAllowed(
      { type: "course-offering", id: courseOfferingId, tenantId: context.tenantId, attributes: { status: "active" } },
      permission,
      { requiredPermissions: [permission], conditions: [{ path: "resource.attributes.status", operator: "equals", value: "active" }] }
    );
    return this.mongo.withTransaction(async (session) => {
      await this.assertOfferingAccess(courseOfferingId, permission, session);
      const assessment = await this.assessments.findOne({ _id: assessmentId, courseOfferingId }, session);
      if (!assessment) throw new NotFoundException("Assessment was not found.");
      if (assessment.status !== "approved") throw new ConflictException("Only an independently approved assessment can be published.");
      if (!assessment.submittedBy || !assessment.moderatedBy || assessment.submittedBy === assessment.moderatedBy) {
        throw new ConflictException("Publication requires verified, distinct submitter and moderator attribution.");
      }
      const now = new Date(Math.max(Date.now(), assessment.updatedAt.getTime() + 1));
      const updated = await this.assessments.updateOne(
        { _id: assessmentId, courseOfferingId, status: "approved", updatedAt: assessment.updatedAt },
        { $set: { status: "published", publishedBy: context.subjectId, publishedAt: now, updatedBy: context.subjectId, updatedAt: now }, $inc: { scoreWriteGuardRevision: 1 } },
        session
      );
      if (updated.modifiedCount !== 1) throw new ConflictException("The assessment changed concurrently; refresh and retry.");
      await this.outbox.append({
        eventType: "academic.gradebook.assessment.published",
        schemaVersion: 1,
        aggregateType: "grade-assessment",
        aggregateId: assessmentId,
        payload: { assessmentId, courseOfferingId, submittedBy: assessment.submittedBy, moderatedBy: assessment.moderatedBy, actorSubjectId: context.subjectId }
      }, session);
      return { assessmentId, status: "published", publishedAt: now };
    });
  }

  async listModerationHistory(
    courseOfferingId: string,
    assessmentId: string
  ): Promise<{ items: Array<Omit<GradeAssessmentModerationRecord, "tenantId">>; limit: number }> {
    const permission = "academic.gradebook.assessment.moderate";
    await this.assertOfferingAccess(courseOfferingId, permission);
    this.assertGradebookIdentifier(assessmentId, "assessment identifier");
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async (session) => {
      await this.assertOfferingAccess(courseOfferingId, permission, session);
      const assessment = await this.assessments.findOne({ _id: assessmentId, courseOfferingId }, session);
      if (!assessment) throw new NotFoundException("Assessment was not found.");
      const items = await this.moderationHistory.find({ courseOfferingId, assessmentId }, session)
        .sort({ createdAt: 1, _id: 1 }).limit(100).toArray();
      await this.outbox.append({
        eventType: "academic.gradebook.assessment.moderation-history.read",
        schemaVersion: 1,
        aggregateType: "grade-assessment",
        aggregateId: assessmentId,
        payload: { assessmentId, courseOfferingId, count: items.length, actorSubjectId: context.subjectId }
      }, session);
      return {
        items: items.map(({ tenantId: _tenantId, ...item }) => item),
        limit: 100
      };
    });
  }


  private safeGradingScheme(scheme: GradebookGradingSchemeDocument) {
    return {
      _id: scheme._id,
      courseOfferingId: scheme.courseOfferingId,
      version: scheme.version,
      name: scheme.name,
      bands: scheme.bands,
      status: scheme.status,
      createdAt: scheme.createdAt,
      updatedAt: scheme.updatedAt,
      ...(scheme.activatedAt ? { activatedAt: scheme.activatedAt } : {}),
      ...(scheme.retiredAt ? { retiredAt: scheme.retiredAt } : {}),
      ...(scheme.retirementReason ? { retirementReason: scheme.retirementReason } : {})
    };
  }

  async listGradingSchemes(courseOfferingId: string): Promise<{ items: ReturnType<GradebookService["safeGradingScheme"]>[]; limit: number }> {
    const permission = "academic.gradebook.grading-scheme.read";
    this.assertGradebookIdentifier(courseOfferingId, "course offering identifier");
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async (session) => {
      await this.assertOfferingAccess(courseOfferingId, permission, session);
      const rows = await this.gradingSchemes.find({ courseOfferingId }, session)
        .sort({ version: -1, _id: 1 }).limit(100).toArray();
      await this.outbox.append({
        eventType: "academic.gradebook.grading-schemes.read",
        schemaVersion: 1,
        aggregateType: "course-offering",
        aggregateId: courseOfferingId,
        payload: { courseOfferingId, schemeCount: rows.length, actorSubjectId: context.subjectId }
      }, session);
      return { items: rows.map(row => this.safeGradingScheme(row)), limit: 100 };
    });
  }

  async createGradingScheme(courseOfferingId: string, input: CreateGradebookGradingSchemeInput) {
    const permission = "academic.gradebook.grading-scheme.create";
    this.assertGradebookIdentifier(courseOfferingId, "course offering identifier");
    if (!input || typeof input !== "object" || Array.isArray(input) ||
        Object.keys(input).some(key => !["name", "bands"].includes(key))) {
      throw new BadRequestException("Grading scheme requests contain unsupported properties.");
    }
    const name = typeof input.name === "string" ? input.name.trim() : "";
    if (name.length < 2 || name.length > 120 || !Array.isArray(input.bands) ||
        input.bands.length < 2 || input.bands.length > 20) {
      throw new BadRequestException("A grading scheme name and between 2 and 20 grade bands are required.");
    }
    const bands: GradebookGradingBand[] = [];
    const grades = new Set<string>();
    const thresholds = new Set<number>();
    for (const raw of input.bands) {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        throw new BadRequestException("Every grading band must be an object.");
      }
      const item = raw as Record<string, unknown>;
      if (Object.keys(item).some(key => !["grade", "minimumPercentage", "gradePoint"].includes(key))) {
        throw new BadRequestException("Grading bands contain unsupported properties.");
      }
      const grade = typeof item.grade === "string" ? item.grade.trim() : "";
      const minimumPercentage = item.minimumPercentage;
      const gradePoint = item.gradePoint;
      if (!grade || grade.length > 16 || grades.has(grade) ||
          typeof minimumPercentage !== "number" || !Number.isFinite(minimumPercentage) ||
          minimumPercentage < 0 || minimumPercentage > 100 || thresholds.has(minimumPercentage) ||
          typeof gradePoint !== "number" || !Number.isFinite(gradePoint) || gradePoint < 0 || gradePoint > 10) {
        throw new BadRequestException("Grading bands require unique labels, unique thresholds from 0 to 100 and grade points from 0 to 10.");
      }
      grades.add(grade);
      thresholds.add(minimumPercentage);
      bands.push({ grade, minimumPercentage, gradePoint });
    }
    bands.sort((left, right) => left.minimumPercentage - right.minimumPercentage);
    if (bands[0].minimumPercentage !== 0) {
      throw new BadRequestException("The first grading band must start at 0 percent.");
    }
    const context = this.tenantContext.require();
    try {
      return await this.mongo.withTransaction(async (session) => {
        await this.assertOfferingAccess(courseOfferingId, permission, session);
        const latest = await this.gradingSchemes.find({ courseOfferingId }, session)
          .sort({ version: -1 }).limit(1).toArray();
        const version = (latest[0]?.version ?? 0) + 1;
        if (!Number.isSafeInteger(version) || version > 2_147_483_647) {
          throw new ConflictException("The grading scheme version limit has been reached.");
        }
        const now = new Date();
        const scheme: GradebookGradingSchemeDocument = {
          _id: randomUUID(),
          tenantId: context.tenantId,
          courseOfferingId,
          version,
          name,
          bands,
          status: "draft",
          createdBy: context.subjectId,
          createdAt: now,
          updatedAt: now
        };
        await this.gradingSchemes.insertOne(scheme, session);
        await this.outbox.append({
          eventType: "academic.gradebook.grading-scheme.created",
          schemaVersion: 1,
          aggregateType: "gradebook-grading-scheme",
          aggregateId: scheme._id,
          payload: { schemeId: scheme._id, courseOfferingId, version, bandCount: bands.length, actorSubjectId: context.subjectId }
        }, session);
        return this.safeGradingScheme(scheme);
      });
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && (error as { code?: unknown }).code === 11000) {
        throw new ConflictException("A grading scheme version was created concurrently; reload and retry.");
      }
      throw error;
    }
  }

  async activateGradingScheme(courseOfferingId: string, schemeId: string): Promise<{ schemeId: string; courseOfferingId: string; status: "active"; activatedAt: Date }> {
    const permission = "academic.gradebook.grading-scheme.activate";
    this.assertGradebookIdentifier(courseOfferingId, "course offering identifier");
    this.assertGradebookIdentifier(schemeId, "grading scheme identifier");
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async (session) => {
      await this.assertOfferingAccess(courseOfferingId, permission, session);
      const target = await this.gradingSchemes.findOne({ _id: schemeId, courseOfferingId }, session);
      if (!target) throw new NotFoundException("The grading scheme was not found in this course offering.");
      if (target.status !== "draft") throw new ConflictException("Only a draft grading scheme can be activated.");
      const active = await this.gradingSchemes.find({ courseOfferingId, status: "active" }, session).limit(1).toArray();
      const now = new Date(Math.max(Date.now(), target.updatedAt.getTime() + 1));
      let retiredSchemeId: string | undefined;
      if (active.length) {
        const previous = active[0];
        retiredSchemeId = previous._id;
        const retired = await this.gradingSchemes.updateOne(
          { _id: previous._id, courseOfferingId, status: "active", updatedAt: previous.updatedAt },
          { $set: { status: "retired", retiredBy: context.subjectId, retiredAt: now, updatedAt: now } },
          session
        );
        if (retired.modifiedCount !== 1) throw new ConflictException("The active grading scheme changed concurrently; reload and retry.");
      }
      const activated = await this.gradingSchemes.updateOne(
        { _id: schemeId, courseOfferingId, status: "draft", updatedAt: target.updatedAt },
        { $set: { status: "active", activatedBy: context.subjectId, activatedAt: now, updatedAt: now } },
        session
      );
      if (activated.modifiedCount !== 1) throw new ConflictException("The draft grading scheme changed concurrently; reload and retry.");
      await this.outbox.append({
        eventType: "academic.gradebook.grading-scheme.activated",
        schemaVersion: 1,
        aggregateType: "gradebook-grading-scheme",
        aggregateId: schemeId,
        payload: { schemeId, courseOfferingId, ...(retiredSchemeId ? { retiredSchemeId } : {}), actorSubjectId: context.subjectId }
      }, session);
      return { schemeId, courseOfferingId, status: "active", activatedAt: now };
    });
  }

  async retireGradingScheme(courseOfferingId: string, schemeId: string, input: RetireGradebookGradingSchemeInput): Promise<{ schemeId: string; courseOfferingId: string; status: "retired"; retiredAt: Date }> {
    const permission = "academic.gradebook.grading-scheme.retire";
    this.assertGradebookIdentifier(courseOfferingId, "course offering identifier");
    this.assertGradebookIdentifier(schemeId, "grading scheme identifier");
    const reason = typeof input?.reason === "string" ? input.reason.trim() : "";
    const expectedUpdatedAtInput = input?.expectedUpdatedAt;
    if (reason.length < 10 || reason.length > 2000 ||
        typeof expectedUpdatedAtInput !== "string" || !Number.isFinite(Date.parse(expectedUpdatedAtInput))) {
      throw new BadRequestException("A retirement reason of 10–2000 characters and the current updatedAt revision are required.");
    }
    const expectedUpdatedAt = new Date(expectedUpdatedAtInput);
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async (session) => {
      await this.assertOfferingAccess(courseOfferingId, permission, session);
      const target = await this.gradingSchemes.findOne({ _id: schemeId, courseOfferingId }, session);
      if (!target) throw new NotFoundException("The grading scheme was not found in this course offering.");
      if (target.status !== "active") throw new ConflictException("Only an active grading scheme can be retired.");
      if (target.updatedAt.getTime() !== expectedUpdatedAt.getTime()) {
        throw new ConflictException("The grading scheme changed after it was loaded; refresh before retiring.");
      }
      const now = new Date(Math.max(Date.now(), target.updatedAt.getTime() + 1));
      const updated = await this.gradingSchemes.updateOne(
        { _id: schemeId, courseOfferingId, status: "active", updatedAt: target.updatedAt },
        { $set: { status: "retired", retiredBy: context.subjectId, retiredAt: now, retirementReason: reason, updatedAt: now } },
        session
      );
      if (updated.modifiedCount !== 1) throw new ConflictException("The grading scheme changed concurrently; reload and retry.");
      await this.outbox.append({
        eventType: "academic.gradebook.grading-scheme.retired",
        schemaVersion: 1,
        aggregateType: "gradebook-grading-scheme",
        aggregateId: schemeId,
        payload: { schemeId, courseOfferingId, reason, actorSubjectId: context.subjectId }
      }, session);
      return { schemeId, courseOfferingId, status: "retired", retiredAt: now };
    });
  }

  async calculateCourseResults(courseOfferingId: string): Promise<{
    courseOfferingId: string;
    assessmentCount: number;
    assessmentIds: string[];
    gradingScheme: { gradingSchemeId: string; version: number; name: string } | null;
    items: Array<{ enrollmentId: string; weightedPercentage: number; grade?: string; gradePoint?: number }>;
    limit: number;
  }> {
    const permission = "academic.gradebook.course-results.read";
    this.assertGradebookIdentifier(courseOfferingId, "course offering identifier");
    const context = this.tenantContext.require();
    this.authorization.assertCurrentAllowed(
      { type: "course-offering", id: courseOfferingId, tenantId: context.tenantId, attributes: { status: "active" } },
      permission,
      { requiredPermissions: [permission], conditions: [{ path: "resource.attributes.status", operator: "equals", value: "active" }] }
    );
    return this.mongo.withTransaction(async (session) => {
      await this.assertOfferingAccess(courseOfferingId, permission, session);
      const assessments = await this.assessments.find({ courseOfferingId, status: "published" }, session)
        .sort({ updatedAt: 1, _id: 1 }).limit(MAX_ASSESSMENTS + 1).toArray();
      if (assessments.length === 0) throw new BadRequestException("Course results require at least one published assessment.");
      if (assessments.length > MAX_ASSESSMENTS) throw new ConflictException("The course exceeds the supported 100-assessment result bound.");
      const totalWeight = assessments.reduce((sum, item) => sum + item.weightPercentage, 0);
      if (Math.abs(totalWeight - 100) > WEIGHT_TOLERANCE) {
        throw new ConflictException("Published assessment weights must total exactly 100 percent before results can be calculated.");
      }
      const enrollments = await this.institutionalResources.find({
        resourceType: "enrollment", status: "active", parentResourceType: "course_offering", parentResourceId: courseOfferingId
      }, session).sort({ resourceId: 1, _id: 1 }).limit(MAX_ROSTER_ENROLLMENTS + 1).toArray();
      if (enrollments.length === 0) throw new BadRequestException("Course results require active enrollments.");
      if (enrollments.length > MAX_ROSTER_ENROLLMENTS) throw new ConflictException("The course roster exceeds the supported 200-enrollment result bound.");
      const enrollmentIds = enrollments.map(item => item.resourceId);
      const enrollmentSet = new Set(enrollmentIds);
      const totals = new Map(enrollmentIds.map(id => [id, 0]));
      for (const assessment of assessments) {
        if (!Number.isFinite(assessment.maxScore) || assessment.maxScore <= 0 ||
            !Number.isFinite(assessment.weightPercentage) || assessment.weightPercentage < 0) {
          throw new ConflictException("A published assessment contains invalid grading configuration.");
        }
        const entries = await this.scoreEntries.find({ assessmentId: assessment._id, courseOfferingId }, session)
          .limit(MAX_ROSTER_ENROLLMENTS + 1).toArray();
        if (entries.length !== enrollmentIds.length ||
            entries.some(entry => !enrollmentSet.has(entry.enrollmentId)) ||
            new Set(entries.map(entry => entry.enrollmentId)).size !== enrollmentIds.length) {
          throw new ConflictException("Published score coverage no longer matches the active course roster.");
        }
        for (const entry of entries) {
          if (entry.status !== "draft" || !Number.isFinite(entry.score) || entry.score < 0 || entry.score > assessment.maxScore) {
            throw new ConflictException("A published score is outside its assessment bounds.");
          }
          totals.set(entry.enrollmentId, (totals.get(entry.enrollmentId) ?? 0) +
            (entry.score / assessment.maxScore) * assessment.weightPercentage);
        }
      }
      const activeSchemes = await this.gradingSchemes.find({ courseOfferingId, status: "active" }, session).limit(2).toArray();
      if (activeSchemes.length > 1) throw new ConflictException("The course offering has more than one active grading scheme.");
      const activeScheme = activeSchemes[0] ?? null;
      if (activeScheme && (!Array.isArray(activeScheme.bands) || activeScheme.bands.length < 2 || activeScheme.bands.length > 20 ||
          activeScheme.bands[0]?.minimumPercentage !== 0 ||
          activeScheme.bands.some((band, index) => !band.grade.trim() || band.grade.length > 16 ||
            !Number.isFinite(band.minimumPercentage) || band.minimumPercentage < 0 || band.minimumPercentage > 100 ||
            !Number.isFinite(band.gradePoint) || band.gradePoint < 0 || band.gradePoint > 10 ||
            (index > 0 && band.minimumPercentage <= activeScheme.bands[index - 1].minimumPercentage)))) {
        throw new ConflictException("The active institutional grading scheme is invalid; no grade mapping was returned.");
      }
      const items = [...enrollmentIds].sort().map(enrollmentId => {
        const weightedPercentage = Math.round((totals.get(enrollmentId) ?? 0) * 100) / 100;
        const band = activeScheme?.bands.reduce<GradebookGradingBand | undefined>(
          (selected, candidate) => candidate.minimumPercentage <= weightedPercentage ? candidate : selected,
          undefined
        );
        return {
          enrollmentId,
          weightedPercentage,
          ...(band ? { grade: band.grade, gradePoint: band.gradePoint } : {})
        };
      });
      await this.outbox.append({
        eventType: "academic.gradebook.course-results.calculated",
        schemaVersion: 1,
        aggregateType: "course-offering",
        aggregateId: courseOfferingId,
        payload: { courseOfferingId, assessmentCount: assessments.length, enrollmentCount: items.length, ...(activeScheme ? { gradingSchemeId: activeScheme._id, gradingSchemeVersion: activeScheme.version } : {}), actorSubjectId: context.subjectId }
      }, session);
      return {
        courseOfferingId,
        assessmentCount: assessments.length,
        assessmentIds: assessments.map(item => item._id).sort(),
        gradingScheme: activeScheme ? { gradingSchemeId: activeScheme._id, version: activeScheme.version, name: activeScheme.name } : null,
        items,
        limit: MAX_ROSTER_ENROLLMENTS
      };
    });
  }

  async listAssessments(courseOfferingId: string): Promise<{ items: GradeAssessmentDocument[]; limit: number }> {
    await this.assertOfferingAccess(courseOfferingId, "academic.gradebook.read");
    const items = await this.assessments.find({ courseOfferingId }).sort({ createdAt: -1, _id: 1 }).limit(MAX_ASSESSMENTS).toArray();
    const safeItems = items.map(item => {
      const safe = { ...item };
      delete safe.scoreWriteGuardRevision;
      return safe;
    });
    return { items: safeItems, limit: MAX_ASSESSMENTS };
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

    let dueAt: Date | undefined;
    if (input.dueAt !== undefined) {
      if (typeof input.dueAt !== "string" || !/^\d{4}-\d{2}-\d{2}T/.test(input.dueAt) || !Number.isFinite(Date.parse(input.dueAt))) {
        throw new BadRequestException("Assessment dueAt must be an ISO date-time.");
      }
      dueAt = new Date(input.dueAt);
    }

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
