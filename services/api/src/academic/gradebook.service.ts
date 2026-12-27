import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { types as utilTypes } from "node:util";
import type { ClientSession, Filter } from "mongodb";
import { AuthorizationService } from "../authorization/authorization.service";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollection } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { AcademicCourseOfferingReference, CreateGradeAssessmentInput, GradeAssessmentDocument, GradeAssessmentEntryDocument, GradeAssessmentModerationRecord, GradeSchemeDocument, GradeBand, GradeSchemeStatus, CreateGradeSchemeInput, AcademicResultSnapshotDocument, CourseResultReleaseEvent, CourseResultReleaseEventPayload, CourseResultReleaseEventResponse, CourseResultReleaseState, CourseResultReleaseDecision, StudentIdentityLinkDocument, TenantMembershipDocument, GradeAssessmentScoreHistoryDocument, ModerateGradeAssessmentInput, ReopenGradeAssessmentInput, SaveDraftGradeScoreInput } from "./gradebook.types";
import type { InstitutionalResourceDocument } from "./institutional-resource.service";
import { AcademicTermDependencyService } from "./academic-term-dependency.service";

const MAX_ASSESSMENTS = 100;
const MAX_ROSTER_ENROLLMENTS = 200;
const WEIGHT_TOLERANCE = 0.000001;

function snapshotGradebookRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || utilTypes.isProxy(value) || Array.isArray(value)) {
    throw new BadRequestException(label + " must be a plain data object.");
  }
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) throw new BadRequestException(label + " must be a plain data object.");
    const keys = Reflect.ownKeys(value);
    const descriptors = Object.getOwnPropertyDescriptors(value);
    const snapshot: Record<string, unknown> = Object.create(null);
    for (const key of keys) {
      if (typeof key !== "string") throw new BadRequestException(label + " contains unsupported properties.");
      const descriptor = descriptors[key];
      if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) {
        throw new BadRequestException(label + " must contain only enumerable own data properties.");
      }
      snapshot[key] = descriptor.value;
    }
    return snapshot;
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw new BadRequestException(label + " could not be safely inspected.");
  }
}

function snapshotGradebookArray(value: unknown, label: string, maximum: number): unknown[] {
  if (typeof value !== "object" || value === null || utilTypes.isProxy(value) || !Array.isArray(value)) {
    throw new BadRequestException(label + " must be an ordinary array.");
  }
  try {
    if (Object.getPrototypeOf(value) !== Array.prototype || value.length > maximum) {
      throw new BadRequestException(label + " must be an ordinary bounded array.");
    }
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || keys.some(key => key !== "length" &&
      (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= value.length))) {
      throw new BadRequestException(label + " must not contain sparse or decorated entries.");
    }
    const descriptors = Object.getOwnPropertyDescriptors(value);
    const result: unknown[] = [];
    for (let index = 0; index < value.length; index++) {
      const descriptor = descriptors[String(index)];
      if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) {
        throw new BadRequestException(label + " must contain only dense data entries.");
      }
      result.push(descriptor.value);
    }
    return result;
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw new BadRequestException(label + " could not be safely inspected.");
  }
}
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function canonicalReleaseEvent(payload: CourseResultReleaseEventPayload): string {
  return JSON.stringify({
    schemaVersion: payload.schemaVersion,
    releaseEventId: payload.releaseEventId,
    tenantId: payload.tenantId,
    courseOfferingId: payload.courseOfferingId,
    snapshotId: payload.snapshotId,
    sourceHash: payload.sourceHash,
    eventType: payload.eventType,
    ...(payload.previousReleaseEventId ? { previousReleaseEventId: payload.previousReleaseEventId } : {}),
    idempotencyKey: payload.idempotencyKey,
    actorSubjectId: payload.actorSubjectId,
    reason: payload.reason,
    occurredAt: payload.occurredAt.toISOString()
  });
}

function createReleaseEventIntegrityHash(payload: CourseResultReleaseEventPayload): string {
  return createHash("sha256").update(canonicalReleaseEvent(payload), "utf8").digest("hex");
}

function publicReleaseEvent(event: CourseResultReleaseEvent): CourseResultReleaseEventResponse {
  return {
    releaseEventId: event.releaseEventId,
    courseOfferingId: event.courseOfferingId,
    snapshotId: event.snapshotId,
    sourceHash: event.sourceHash,
    eventType: event.eventType,
    ...(event.previousReleaseEventId ? { previousReleaseEventId: event.previousReleaseEventId } : {}),
    idempotencyKey: event.idempotencyKey,
    actorSubjectId: event.actorSubjectId,
    reason: event.reason,
    occurredAt: event.occurredAt,
    integrityHash: event.integrityHash
  };
}

function verifyReleaseEventIntegrity(event: CourseResultReleaseEvent): boolean {
  try {
    if (!event || event.schemaVersion !== 1 || !UUID.test(event.releaseEventId) ||
        !IDENTIFIER.test(event.tenantId) || !IDENTIFIER.test(event.courseOfferingId) ||
        !UUID.test(event.snapshotId) || !/^[a-f0-9]{64}$/.test(event.sourceHash) ||
        !["RELEASE", "SUPERSEDE", "REVOKE"].includes(event.eventType) ||
        (event.previousReleaseEventId !== undefined && !UUID.test(event.previousReleaseEventId)) ||
        !UUID.test(event.idempotencyKey) || !IDENTIFIER.test(event.actorSubjectId) ||
        typeof event.reason !== "string" || event.reason.trim().length < 5 || event.reason.length > 2000 ||
        !(event.occurredAt instanceof Date) || !Number.isFinite(event.occurredAt.getTime()) ||
        !/^[a-f0-9]{64}$/.test(event.integrityHash)) return false;
    const payload: CourseResultReleaseEventPayload = {
      schemaVersion: event.schemaVersion,
      releaseEventId: event.releaseEventId,
      tenantId: event.tenantId,
      courseOfferingId: event.courseOfferingId,
      snapshotId: event.snapshotId,
      sourceHash: event.sourceHash,
      eventType: event.eventType,
      ...(event.previousReleaseEventId ? { previousReleaseEventId: event.previousReleaseEventId } : {}),
      idempotencyKey: event.idempotencyKey,
      actorSubjectId: event.actorSubjectId,
      reason: event.reason,
      occurredAt: event.occurredAt
    };
    const expected = Buffer.from(createReleaseEventIntegrityHash(payload), "hex");
    const actual = Buffer.from(event.integrityHash, "hex");
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

@Injectable()
export class GradebookService {
  constructor(
    private readonly mongo: MongoService,
    private readonly tenantContext: TenantContextService,
    private readonly authorization: AuthorizationService,
    private readonly outbox: OutboxWriter,
    private readonly collections: TenantMongoCollectionFactory,
    private readonly termDependencies: AcademicTermDependencyService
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

  private get scoreHistory(): TenantMongoCollection<GradeAssessmentScoreHistoryDocument> {
    return this.collections.forCollection<GradeAssessmentScoreHistoryDocument>("academic_grade_assessment_score_history");
  }

  private get moderationHistory(): TenantMongoCollection<GradeAssessmentModerationRecord> {
    return this.collections.forCollection<GradeAssessmentModerationRecord>("academic_grade_assessment_moderation_history");
  }


  private get gradingSchemes(): TenantMongoCollection<GradeSchemeDocument> {
    return this.collections.forCollection<GradeSchemeDocument>("academic_gradebook_grading_schemes");
  }


  private get resultSnapshots(): TenantMongoCollection<AcademicResultSnapshotDocument> {
    return this.collections.forCollection<AcademicResultSnapshotDocument>("academic_gradebook_result_snapshots");
  }

  private get resultReleaseEvents(): TenantMongoCollection<CourseResultReleaseEvent> {
    return this.collections.forCollection<CourseResultReleaseEvent>("tenant_course_result_release_events");
  }

  private get resultReleaseStates(): TenantMongoCollection<CourseResultReleaseState> {
    return this.collections.forCollection<CourseResultReleaseState>("tenant_course_result_release_state");
  }

  private get studentIdentityLinks(): TenantMongoCollection<StudentIdentityLinkDocument> {
    return this.collections.forCollection<StudentIdentityLinkDocument>("tenant_student_identity_links");
  }

  private get tenantMemberships(): TenantMongoCollection<TenantMembershipDocument> {
    return this.collections.forCollection<TenantMembershipDocument>("tenant_memberships");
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


  async listGradingSchemes(courseOfferingId: string): Promise<{
    items: Array<{
      gradingSchemeId: string; courseOfferingId: string; version: number; name: string;
      bands: GradeBand[]; status: GradeSchemeStatus; createdAt: Date; updatedAt: Date;
      activatedAt?: Date; retiredAt?: Date;
    }>;
    limit: number;
  }> {
    const permission = "academic.gradebook.grading-scheme.read";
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
        payload: { courseOfferingId, versionCount: rows.length, actorSubjectId: context.subjectId }
      }, session);
      return {
        items: rows.map(row => ({
          gradingSchemeId: row._id,
          courseOfferingId: row.courseOfferingId,
          version: row.version,
          name: row.name,
          bands: row.bands,
          status: row.status,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
          ...(row.activatedAt ? { activatedAt: row.activatedAt } : {}),
          ...(row.retiredAt ? { retiredAt: row.retiredAt } : {})
        })),
        limit: 100
      };
    });
  }

  async createGradingScheme(courseOfferingId: string, input: CreateGradeSchemeInput): Promise<{
    gradingSchemeId: string; courseOfferingId: string; version: number; name: string;
    bands: GradeBand[]; status: "draft"; createdAt: Date; updatedAt: Date;
  }> {
    const permission = "academic.gradebook.grading-scheme.create";
    this.assertGradebookIdentifier(courseOfferingId, "course offering identifier");
    const context = this.tenantContext.require();
    const request = snapshotGradebookRecord(input, "Grading scheme request");
    if (Object.keys(request).some(key => !["name", "bands"].includes(key))) {
      throw new BadRequestException("Grading scheme requests contain unsupported properties.");
    }
    const name = typeof request.name === "string" ? request.name.trim() : "";
    const rawBands = snapshotGradebookArray(request.bands, "Grade bands", 20);
    if (!name || name.length > 120 || rawBands.length < 2) {
      throw new BadRequestException("A grading scheme name and between 2 and 20 grade bands are required.");
    }
    const bands: GradeBand[] = [];
    const grades = new Set<string>();
    const thresholds = new Set<number>();
    for (const raw of rawBands) {
      const item = snapshotGradebookRecord(raw, "Grade band");
      if (Object.keys(item).some(key => !["grade", "minimumPercentage", "gradePoint"].includes(key))) {
        throw new BadRequestException("Grade bands contain unsupported properties.");
      }
      const grade = typeof item.grade === "string" ? item.grade.trim() : "";
      const minimumPercentage = item.minimumPercentage;
      const gradePoint = item.gradePoint;
      if (!grade || grade.length > 16 || grades.has(grade) ||
          typeof minimumPercentage !== "number" || !Number.isFinite(minimumPercentage) ||
          minimumPercentage < 0 || minimumPercentage > 100 || thresholds.has(minimumPercentage) ||
          typeof gradePoint !== "number" || !Number.isFinite(gradePoint) || gradePoint < 0 || gradePoint > 10) {
        throw new BadRequestException("Grade bands require unique labels, unique thresholds from 0 to 100 and grade points from 0 to 10.");
      }
      grades.add(grade);
      thresholds.add(minimumPercentage);
      bands.push({ grade, minimumPercentage, gradePoint });
    }
    bands.sort((a, b) => a.minimumPercentage - b.minimumPercentage);
    if (bands[0].minimumPercentage !== 0) throw new BadRequestException("The first grade band must start at 0 percent.");
    return this.mongo.withTransaction(async (session) => {
      await this.assertOfferingAccess(courseOfferingId, permission, session);
      const latest = await this.gradingSchemes.find({ courseOfferingId }, session)
        .sort({ version: -1, _id: -1 }).limit(1).toArray();
      const version = (latest[0]?.version ?? 0) + 1;
      const now = new Date();
      const document: GradeSchemeDocument = {
        _id: randomUUID(), tenantId: context.tenantId, courseOfferingId, version, name, bands, status: "draft",
        createdBy: context.subjectId, updatedBy: context.subjectId, createdAt: now, updatedAt: now
      };
      try {
        await this.gradingSchemes.insertOne(document, session);
      } catch (error) {
        if (error && typeof error === "object" && "code" in error && (error as { code?: unknown }).code === 11000) {
          throw new ConflictException("A grading scheme version was created concurrently; reload and retry.");
        }
        throw error;
      }
      await this.outbox.append({
        eventType: "academic.gradebook.grading-scheme.created",
        schemaVersion: 1,
        aggregateType: "grade-scheme",
        aggregateId: document._id,
        payload: { gradingSchemeId: document._id, courseOfferingId, version, actorSubjectId: context.subjectId }
      }, session);
      return { gradingSchemeId: document._id, courseOfferingId, version, name, bands, status: "draft", createdAt: now, updatedAt: now };
    });
  }

  async activateGradingScheme(courseOfferingId: string, gradingSchemeId: string): Promise<{
    gradingSchemeId: string; courseOfferingId: string; status: "active"; activatedAt: Date;
  }> {
    const permission = "academic.gradebook.grading-scheme.activate";
    this.assertGradebookIdentifier(courseOfferingId, "course offering identifier");
    this.assertGradebookIdentifier(gradingSchemeId, "grading scheme identifier");
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async (session) => {
      await this.assertOfferingAccess(courseOfferingId, permission, session);
      const target = await this.gradingSchemes.findOne({ _id: gradingSchemeId, courseOfferingId, status: "draft" }, session);
      if (!target) throw new NotFoundException("A draft grading scheme for this course offering was not found.");
      const now = new Date(Math.max(Date.now(), target.updatedAt.getTime() + 1));
      const active = await this.gradingSchemes.findOne({ courseOfferingId, status: "active" }, session);
      if (active) {
        const retired = await this.gradingSchemes.updateOne(
          { _id: active._id, courseOfferingId, status: "active", updatedAt: active.updatedAt },
          { $set: { status: "retired", retiredBy: context.subjectId, retiredAt: now, updatedBy: context.subjectId, updatedAt: now } },
          session
        );
        if (retired.modifiedCount !== 1) throw new ConflictException("The active grading scheme changed concurrently; reload and retry.");
      }
      const activated = await this.gradingSchemes.updateOne(
        { _id: gradingSchemeId, courseOfferingId, status: "draft", updatedAt: target.updatedAt },
        { $set: { status: "active", activatedBy: context.subjectId, activatedAt: now, updatedBy: context.subjectId, updatedAt: now } },
        session
      );
      if (activated.modifiedCount !== 1) throw new ConflictException("The draft grading scheme changed concurrently; reload and retry.");
      await this.outbox.append({
        eventType: "academic.gradebook.grading-scheme.activated",
        schemaVersion: 1,
        aggregateType: "grade-scheme",
        aggregateId: gradingSchemeId,
        payload: { gradingSchemeId, courseOfferingId, retiredGradingSchemeId: active?._id ?? null, actorSubjectId: context.subjectId }
      }, session);
      return { gradingSchemeId, courseOfferingId, status: "active", activatedAt: now };
    });
  }

  async retireGradingScheme(courseOfferingId: string, gradingSchemeId: string): Promise<{
    gradingSchemeId: string; courseOfferingId: string; status: "retired"; retiredAt: Date;
  }> {
    const permission = "academic.gradebook.grading-scheme.retire";
    this.assertGradebookIdentifier(courseOfferingId, "course offering identifier");
    this.assertGradebookIdentifier(gradingSchemeId, "grading scheme identifier");
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async (session) => {
      await this.assertOfferingAccess(courseOfferingId, permission, session);
      const active = await this.gradingSchemes.findOne({ _id: gradingSchemeId, courseOfferingId, status: "active" }, session);
      if (!active) throw new ConflictException("Only an active grading scheme can be retired.");
      const now = new Date(Math.max(Date.now(), active.updatedAt.getTime() + 1));
      const retired = await this.gradingSchemes.updateOne(
        { _id: gradingSchemeId, courseOfferingId, status: "active", updatedAt: active.updatedAt },
        { $set: { status: "retired", retiredBy: context.subjectId, updatedBy: context.subjectId, retiredAt: now, updatedAt: now } },
        session
      );
      if (retired.modifiedCount !== 1) throw new ConflictException("The grading scheme changed concurrently; reload and retry.");
      await this.outbox.append({
        eventType: "academic.gradebook.grading-scheme.retired",
        schemaVersion: 1,
        aggregateType: "grade-scheme",
        aggregateId: gradingSchemeId,
        payload: { gradingSchemeId, courseOfferingId, actorSubjectId: context.subjectId }
      }, session);
      return { gradingSchemeId, courseOfferingId, status: "retired", retiredAt: now };
    });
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

  async listOfferingStudentAccountLinks(courseOfferingId: string): Promise<{
    courseOfferingId: string;
    items: Array<{
      enrollmentId: string;
      studentResourceId: string | null;
      subjectId: string | null;
      status: "ACTIVE" | "INVALID" | "UNLINKED" | "STUDENT_RECORD_MISSING";
      linkedAt?: Date;
    }>;
    limit: number;
  }> {
    const permission = "academic.records.student-identity.read";
    await this.assertOfferingAccess(courseOfferingId, permission);
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async session => {
      await this.assertOfferingAccess(courseOfferingId, permission, session);
      const enrollments = await this.institutionalResources.find({
        resourceType: "enrollment",
        status: "active",
        parentResourceType: "course_offering",
        parentResourceId: courseOfferingId
      }, session).sort({ resourceId: 1, _id: 1 }).limit(MAX_ROSTER_ENROLLMENTS + 1).toArray();
      if (enrollments.length > MAX_ROSTER_ENROLLMENTS) {
        throw new ConflictException("The course roster exceeds the supported 200-enrollment page; no account-link projection was returned.");
      }
      const enrollmentStudentIds = enrollments
        .map(row => row.studentResourceId)
        .filter((value): value is string => typeof value === "string");
      if (new Set(enrollmentStudentIds).size !== enrollmentStudentIds.length) {
        throw new ConflictException("Multiple active enrollments point to the same student record; no account-link projection was returned.");
      }
      const studentIds = [...new Set(enrollmentStudentIds)];
      const students = studentIds.length ? await this.institutionalResources.find({
        resourceType: "student",
        status: "active",
        resourceId: { $in: studentIds }
      }, session).toArray() : [];
      const activeStudentIds = new Set(students.map(student => student.resourceId));
      if (studentIds.some(id => !activeStudentIds.has(id))) {
        throw new ConflictException("An enrollment points to an inactive or missing student record; no account-link projection was returned.");
      }
      const links = studentIds.length ? await this.studentIdentityLinks.find({
        studentResourceId: { $in: studentIds },
        status: "ACTIVE"
      }, session).limit(MAX_ROSTER_ENROLLMENTS + 1).toArray() : [];
      if (links.length > MAX_ROSTER_ENROLLMENTS ||
          new Set(links.map(link => link.studentResourceId)).size !== links.length ||
          new Set(links.map(link => link.subjectId)).size !== links.length ||
          links.some(link => link.tenantId !== context.tenantId ||
            !IDENTIFIER.test(link.subjectId) || !UUID.test(link.studentResourceId) ||
            !(link.linkedAt instanceof Date) || !Number.isFinite(link.linkedAt.getTime()) ||
            !IDENTIFIER.test(link.linkedBy))) {
        throw new ServiceUnavailableException("The active student account-link projection is ambiguous or invalid.");
      }
      const subjectIds = links.map(link => link.subjectId);
      const memberships = subjectIds.length ? await this.tenantMemberships.find({
        subjectId: { $in: subjectIds },
        status: "active"
      }, session).toArray() : [];
      const activeStudentSubjects = new Set(memberships
        .filter(membership => membership.tenantId === context.tenantId &&
          Array.isArray(membership.roles) && membership.roles.includes("student"))
        .map(membership => membership.subjectId));
      const linkByStudent = new Map(links.map(link => [link.studentResourceId, link]));
      await this.outbox.append({
        eventType: "academic.records.student-identity-links.read",
        schemaVersion: 1,
        aggregateType: "course-offering",
        aggregateId: courseOfferingId,
        payload: {
          courseOfferingId,
          enrollmentCount: enrollments.length,
          activeAccountLinkCount: links.length,
          actorSubjectId: context.subjectId
        }
      }, session);
      return {
        courseOfferingId,
        items: enrollments.map(enrollment => {
          const studentResourceId = typeof enrollment.studentResourceId === "string"
            ? enrollment.studentResourceId : null;
          if (!studentResourceId) {
            return { enrollmentId: enrollment.resourceId, studentResourceId: null, subjectId: null, status: "STUDENT_RECORD_MISSING" as const };
          }
          const link = linkByStudent.get(studentResourceId);
          if (!link) {
            return { enrollmentId: enrollment.resourceId, studentResourceId, subjectId: null, status: "UNLINKED" as const };
          }
          return {
            enrollmentId: enrollment.resourceId,
            studentResourceId,
            subjectId: link.subjectId,
            status: activeStudentSubjects.has(link.subjectId) ? "ACTIVE" as const : "INVALID" as const,
            linkedAt: link.linkedAt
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

  async listScoreHistory(
    courseOfferingId: string,
    assessmentId: string,
    enrollmentId: string
  ): Promise<{ items: Array<Omit<GradeAssessmentScoreHistoryDocument, "tenantId">>; limit: number }> {
    const permission = "academic.gradebook.score.history.read";
    await this.assertOfferingAccess(courseOfferingId, permission);
    this.assertGradebookIdentifier(assessmentId, "assessment identifier");
    this.assertGradebookIdentifier(enrollmentId, "enrollment identifier");
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async (session) => {
      await this.assertOfferingAccess(courseOfferingId, permission, session);
      const assessment = await this.assessments.findOne({ _id: assessmentId, courseOfferingId }, session);
      if (!assessment) throw new NotFoundException("Assessment was not found.");
      const enrollment = await this.institutionalResources.findOne({
        resourceType: "enrollment",
        resourceId: enrollmentId,
        status: "active",
        parentResourceType: "course_offering",
        parentResourceId: courseOfferingId
      }, session);
      if (!enrollment) throw new NotFoundException("An active enrollment was not found in this course offering and tenant.");
      const rows = await this.scoreHistory.find({ courseOfferingId, assessmentId, enrollmentId }, session)
        .sort({ revision: 1, _id: 1 }).limit(100).toArray();
      await this.outbox.append({
        eventType: "academic.gradebook.score.history.read",
        schemaVersion: 1,
        aggregateType: "grade-assessment-entry",
        aggregateId: assessmentId,
        payload: { courseOfferingId, assessmentId, enrollmentId, count: rows.length, actorSubjectId: context.subjectId }
      }, session);
      return {
        items: rows.map(({ tenantId: _tenantId, ...item }) => item),
        limit: 100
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

      await this.scoreHistory.insertOne({
        _id: randomUUID(),
        tenantId: context.tenantId,
        courseOfferingId,
        assessmentId,
        enrollmentId,
        scoreEntryId: saved._id,
        revision: saved.revision,
        previousScore: existing?.score ?? null,
        score: saved.score,
        actorSubjectId: context.subjectId,
        occurredAt: now
      }, session);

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

  async calculateCourseResults(courseOfferingId: string): Promise<{
    courseOfferingId: string;
    assessmentCount: number;
    assessmentIds: string[];
    gradingScheme: null | {
      gradingSchemeId: string; version: number; name: string; bands: GradeBand[];
    };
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

      const activeScheme = await this.gradingSchemes.findOne({ courseOfferingId, status: "active" }, session);
      if (activeScheme) {
        const grades = new Set<string>();
        const thresholds = new Set<number>();
        const validBands = Array.isArray(activeScheme.bands) && activeScheme.bands.length >= 2 &&
          activeScheme.bands.length <= 20 && activeScheme.bands.every((band, index) => {
            const valid = !!band && typeof band.grade === "string" && band.grade.trim().length > 0 &&
              band.grade.length <= 16 && !grades.has(band.grade) &&
              Number.isFinite(band.minimumPercentage) && band.minimumPercentage >= 0 &&
              band.minimumPercentage <= 100 && !thresholds.has(band.minimumPercentage) &&
              Number.isFinite(band.gradePoint) && band.gradePoint >= 0 && band.gradePoint <= 10 &&
              (index === 0 ? band.minimumPercentage === 0 :
                band.minimumPercentage > activeScheme.bands[index - 1].minimumPercentage);
            if (valid) {
              grades.add(band.grade);
              thresholds.add(band.minimumPercentage);
            }
            return valid;
          });
        if (!validBands) throw new ConflictException("The active institutional grading scheme is invalid; result mapping was stopped.");
      }

      const items = [...enrollmentIds].sort().map(enrollmentId => {
        const weightedPercentage = Math.round((totals.get(enrollmentId) ?? 0) * 100) / 100;
        const band = activeScheme?.bands.reduce<GradeBand | undefined>(
          (selected, candidate) => candidate.minimumPercentage <= weightedPercentage ? candidate : selected,
          undefined
        );
        return {
          enrollmentId,
          weightedPercentage,
          ...(band ? { grade: band.grade, gradePoint: band.gradePoint } : {})
        };
      });
      const gradingScheme = activeScheme ? {
        gradingSchemeId: activeScheme._id,
        version: activeScheme.version,
        name: activeScheme.name,
        bands: activeScheme.bands
      } : null;
      await this.outbox.append({
        eventType: "academic.gradebook.course-results.calculated",
        schemaVersion: 1,
        aggregateType: "course-offering",
        aggregateId: courseOfferingId,
        payload: {
          courseOfferingId, assessmentCount: assessments.length, enrollmentCount: items.length,
          gradingSchemeId: activeScheme?._id ?? null, gradingSchemeVersion: activeScheme?.version ?? null,
          actorSubjectId: context.subjectId
        }
      }, session);
      return {
        courseOfferingId,
        assessmentCount: assessments.length,
        assessmentIds: assessments.map(item => item._id).sort(),
        gradingScheme,
        items,
        limit: MAX_ROSTER_ENROLLMENTS
      };
    });
  }


  private snapshotSource(snapshot: AcademicResultSnapshotDocument) {
    return {
      tenantId: snapshot.tenantId,
      snapshotId: snapshot.snapshotId,
      courseOfferingId: snapshot.courseOfferingId,
      assessmentIds: snapshot.assessmentIds,
      assessmentCount: snapshot.assessmentCount,
      gradingScheme: snapshot.gradingScheme,
      items: snapshot.items,
      createdBy: snapshot.createdBy,
      createdAt: snapshot.createdAt
    };
  }

  private verifySnapshotIntegrity(snapshot: AcademicResultSnapshotDocument): void {
    const expected = createHash("sha256").update(JSON.stringify(this.snapshotSource(snapshot))).digest("hex");
    if (expected !== snapshot.sourceHash) {
      throw new ServiceUnavailableException("An academic result snapshot failed its integrity check.");
    }
  }

  private publicSnapshot(snapshot: AcademicResultSnapshotDocument) {
    return {
      snapshotId: snapshot.snapshotId,
      courseOfferingId: snapshot.courseOfferingId,
      assessmentIds: snapshot.assessmentIds,
      assessmentCount: snapshot.assessmentCount,
      gradingScheme: snapshot.gradingScheme,
      items: snapshot.items,
      createdBy: snapshot.createdBy,
      createdAt: snapshot.createdAt,
      sourceHash: snapshot.sourceHash
    };
  }

  async createCourseResultsSnapshot(courseOfferingId: string): Promise<ReturnType<GradebookService["publicSnapshot"]>> {
    const permission = "academic.gradebook.course-results.snapshot.create";
    this.assertGradebookIdentifier(courseOfferingId, "course offering identifier");
    await this.assertOfferingAccess(courseOfferingId, permission);
    // Calculation captures the exact published assessment, active roster and scheme version
    // in its own transaction. The snapshot then freezes that calculated source as append-only data.
    const calculated = await this.calculateCourseResults(courseOfferingId);
    const context = this.tenantContext.require();
    const snapshotId = randomUUID();
    const createdAt = new Date();
    const source = {
      tenantId: context.tenantId,
      snapshotId,
      courseOfferingId,
      assessmentIds: calculated.assessmentIds,
      assessmentCount: calculated.assessmentCount,
      gradingScheme: calculated.gradingScheme,
      items: calculated.items,
      createdBy: context.subjectId,
      createdAt
    };
    const sourceHash = createHash("sha256").update(JSON.stringify(source)).digest("hex");
    const document: AcademicResultSnapshotDocument = {
      _id: snapshotId,
      ...source,
      sourceHash
    };
    return this.mongo.withTransaction(async (session) => {
      await this.assertOfferingAccess(courseOfferingId, permission, session);
      await this.resultSnapshots.insertOne(document, session);
      await this.outbox.append({
        eventType: "academic.gradebook.course-results.snapshot.created",
        schemaVersion: 1,
        aggregateType: "course-result-snapshot",
        aggregateId: snapshotId,
        payload: {
          snapshotId,
          courseOfferingId,
          assessmentCount: calculated.assessmentCount,
          enrollmentCount: calculated.items.length,
          gradingSchemeId: calculated.gradingScheme?.gradingSchemeId ?? null,
          gradingSchemeVersion: calculated.gradingScheme?.version ?? null,
          sourceHash,
          actorSubjectId: context.subjectId
        }
      }, session);
      return this.publicSnapshot(document);
    });
  }

  async listCourseResultsSnapshots(courseOfferingId: string, cursor?: string): Promise<{
    items: Array<ReturnType<GradebookService["publicSnapshot"]>>;
    limit: 50;
    hasMore: boolean;
    nextCursor: string | null;
  }> {
    const permission = "academic.gradebook.course-results.snapshot.read";
    this.assertGradebookIdentifier(courseOfferingId, "course offering identifier");
    if (cursor !== undefined && (typeof cursor !== "string" || !IDENTIFIER.test(cursor))) {
      throw new BadRequestException("A valid course-result snapshot continuation cursor is required.");
    }
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async (session) => {
      await this.assertOfferingAccess(courseOfferingId, permission, session);
      let cursorFilter: Filter<AcademicResultSnapshotDocument> = {};
      if (cursor !== undefined) {
        const anchor = await this.resultSnapshots.findOne({ snapshotId: cursor, courseOfferingId }, session);
        if (!anchor) throw new BadRequestException("The course-result snapshot continuation cursor is invalid or expired.");
        this.verifySnapshotIntegrity(anchor);
        cursorFilter = {
          $or: [
            { createdAt: { $lt: anchor.createdAt } },
            { createdAt: anchor.createdAt, snapshotId: { $lt: cursor } }
          ]
        };
      }
      const rows = await this.resultSnapshots.find({ courseOfferingId, ...cursorFilter }, session)
        .sort({ createdAt: -1, snapshotId: -1 }).limit(51).toArray();
      const page = rows.slice(0, 50);
      for (const snapshot of page) this.verifySnapshotIntegrity(snapshot);
      const hasMore = rows.length > 50;
      await this.outbox.append({
        eventType: "academic.gradebook.course-results.snapshots.read",
        schemaVersion: 1,
        aggregateType: "course-offering",
        aggregateId: courseOfferingId,
        payload: { courseOfferingId, snapshotCount: page.length, hasMore, actorSubjectId: context.subjectId }
      }, session);
      return {
        items: page.map(snapshot => this.publicSnapshot(snapshot)),
        limit: 50 as const,
        hasMore,
        nextCursor: hasMore ? page[page.length - 1].snapshotId : null
      };
    });
  }



  async transitionCourseResultRelease(
    courseOfferingId: string,
    snapshotId: string,
    decision: CourseResultReleaseDecision,
    input: { reason?: unknown; idempotencyKey?: unknown }
  ): Promise<CourseResultReleaseEventResponse> {
    this.assertGradebookIdentifier(courseOfferingId, "course offering identifier");
    if (!UUID.test(snapshotId)) throw new BadRequestException("A valid immutable result snapshot identifier is required.");
    if (!["RELEASE", "SUPERSEDE", "REVOKE"].includes(decision)) {
      throw new BadRequestException("A RELEASE, SUPERSEDE or REVOKE decision is required.");
    }
    if (!input || typeof input !== "object" || Array.isArray(input) ||
        Object.keys(input).some(key => !["reason", "idempotencyKey"].includes(key))) {
      throw new BadRequestException("Release decisions contain unsupported properties.");
    }
    const reason = typeof input.reason === "string" ? input.reason.trim() : "";
    const idempotencyKey = typeof input.idempotencyKey === "string" ? input.idempotencyKey : "";
    if (reason.length < 5 || reason.length > 2000 || !UUID.test(idempotencyKey)) {
      throw new BadRequestException("A decision reason between 5 and 2000 characters and a UUID idempotency key are required.");
    }
    const permission = decision === "RELEASE"
      ? "academic.gradebook.course-results.release"
      : decision === "SUPERSEDE"
        ? "academic.gradebook.course-results.supersede"
        : "academic.gradebook.course-results.revoke";
    const context = this.tenantContext.require();

    await this.assertOfferingAccess(courseOfferingId, permission);
    const preflightSnapshot = await this.resultSnapshots.findOne({ snapshotId, courseOfferingId });
    if (!preflightSnapshot) throw new NotFoundException("The immutable result snapshot was not found.");
    this.verifySnapshotIntegrity(preflightSnapshot);
    if (preflightSnapshot.createdBy === context.subjectId) {
      await this.mongo.withTransaction(async session => {
        await this.outbox.append({
          eventType: "academic.gradebook.course-results.release.self-approval.denied",
          schemaVersion: 1,
          aggregateType: "course-result-snapshot",
          aggregateId: snapshotId,
          payload: { courseOfferingId, snapshotId, decision, actorSubjectId: context.subjectId }
        }, session);
      });
      throw new ForbiddenException("The snapshot creator cannot approve their own institutional result release.");
    }

    return this.mongo.withTransaction(async session => {
      await this.assertOfferingAccess(courseOfferingId, permission, session);
      const snapshot = await this.resultSnapshots.findOne({ snapshotId, courseOfferingId }, session);
      if (!snapshot) throw new NotFoundException("The immutable result snapshot was not found.");
      this.verifySnapshotIntegrity(snapshot);
      if (snapshot.sourceHash !== preflightSnapshot.sourceHash) {
        throw new ConflictException("The immutable result snapshot changed during the release decision.");
      }

      const existing = await this.resultReleaseEvents.findOne({ courseOfferingId, idempotencyKey }, session);
      if (existing) {
        if (!verifyReleaseEventIntegrity(existing)) {
          throw new ServiceUnavailableException("The existing idempotent release event failed integrity verification.");
        }
        const sameRequest = existing.eventType === decision && existing.snapshotId === snapshotId &&
          existing.sourceHash === snapshot.sourceHash && existing.actorSubjectId === context.subjectId &&
          existing.reason === reason;
        if (!sameRequest) throw new ConflictException("This idempotency key was already used for a different release decision.");
        return publicReleaseEvent(existing);
      }

      if (decision !== "REVOKE") {
        const roster = await this.institutionalResources.find({
          resourceType: "enrollment",
          status: "active",
          parentResourceType: "course_offering",
          parentResourceId: courseOfferingId
        }, session).sort({ resourceId: 1 }).limit(MAX_ROSTER_ENROLLMENTS + 1).toArray();
        if (roster.length === 0 || roster.length > MAX_ROSTER_ENROLLMENTS || roster.length !== snapshot.items.length) {
          throw new ConflictException("The active enrollment roster no longer matches the immutable result snapshot.");
        }
        const snapshotEnrollmentIds = new Set(snapshot.items.map(item => item.enrollmentId));
        if (roster.some(row => !snapshotEnrollmentIds.has(row.resourceId)) ||
            snapshot.items.some(item => !roster.some(row => row.resourceId === item.enrollmentId))) {
          throw new ConflictException("The immutable result snapshot does not match the current active enrollment roster.");
        }
        const studentIds = roster.map(row => row.studentResourceId).filter((id): id is string => typeof id === "string");
        if (studentIds.length !== roster.length || studentIds.some(id => !IDENTIFIER.test(id)) ||
            new Set(studentIds).size !== studentIds.length) {
          throw new ConflictException("Every active enrollment must have one unique, explicit student-resource link before results can be released.");
        }
        const students = await this.institutionalResources.find({
          resourceType: "student", status: "active", resourceId: { $in: studentIds }
        }, session).limit(MAX_ROSTER_ENROLLMENTS + 1).toArray();
        if (students.length !== studentIds.length ||
            new Set(students.map(student => student.resourceId)).size !== studentIds.length) {
          throw new ConflictException("Every active enrollment must resolve to an active student record in this tenant.");
        }
        const identityLinks = await this.studentIdentityLinks.find({
          studentResourceId: { $in: studentIds },
          status: "ACTIVE"
        }, session).limit(MAX_ROSTER_ENROLLMENTS + 1).toArray();
        if (identityLinks.length !== studentIds.length ||
            new Set(identityLinks.map(link => link.studentResourceId)).size !== studentIds.length ||
            new Set(identityLinks.map(link => link.subjectId)).size !== studentIds.length ||
            identityLinks.some(link => link.tenantId !== context.tenantId ||
              !IDENTIFIER.test(link.subjectId) || !IDENTIFIER.test(link.studentResourceId) ||
              !(link.linkedAt instanceof Date) || !Number.isFinite(link.linkedAt.getTime()) ||
              !IDENTIFIER.test(link.linkedBy))) {
          throw new ConflictException("Every active enrollment must have exactly one valid authenticated student-account identity link before institutional results can be released.");
        }
        const linkedSubjects = identityLinks.map(link => link.subjectId);
        const memberships = await this.tenantMemberships.find({
          subjectId: { $in: linkedSubjects },
          status: "active"
        }, session).limit(MAX_ROSTER_ENROLLMENTS + 1).toArray();
        if (memberships.length !== studentIds.length ||
            new Set(memberships.map(membership => membership.subjectId)).size !== studentIds.length ||
            memberships.some(membership => membership.tenantId !== context.tenantId ||
              !Array.isArray(membership.roles) || !membership.roles.includes("student"))) {
          throw new ConflictException("Every linked student account must retain an active student membership in this tenant before results can be released.");
        }
      }

      const state = await this.resultReleaseStates.findOne({ courseOfferingId }, session);
      if (state && (state.tenantId !== context.tenantId ||
          !Number.isSafeInteger(state.version) || state.version < 1 ||
          !UUID.test(state.latestEventId) || !UUID.test(state.snapshotId) ||
          !/^[a-f0-9]{64}$/.test(state.sourceHash) ||
          !(state.updatedAt instanceof Date) || !Number.isFinite(state.updatedAt.getTime()))) {
        throw new ServiceUnavailableException("The current course-result release state is invalid.");
      }
      if (decision === "RELEASE" && state?.status === "RELEASED") {
        throw new ConflictException("A course-result release is already active; use supersede or revoke.");
      }
      if (decision === "SUPERSEDE" &&
          (!state || state.status !== "RELEASED" || state.snapshotId === snapshotId)) {
        throw new ConflictException("Supersede requires a different snapshot and an active current release.");
      }
      if (decision === "REVOKE" &&
          (!state || state.status !== "RELEASED" || state.snapshotId !== snapshotId)) {
        throw new ConflictException("Revoke must target the exact currently released snapshot.");
      }

      const now = new Date();
      const occurredAt = state
        ? new Date(Math.max(now.getTime(), state.updatedAt.getTime() + 1))
        : now;
      const eventPayload: CourseResultReleaseEventPayload = {
        tenantId: context.tenantId,
        schemaVersion: 1,
        releaseEventId: randomUUID(),
        courseOfferingId,
        snapshotId,
        sourceHash: snapshot.sourceHash,
        eventType: decision,
        ...(state ? { previousReleaseEventId: state.latestEventId } : {}),
        idempotencyKey,
        actorSubjectId: context.subjectId,
        reason,
        occurredAt
      };
      const event: CourseResultReleaseEvent = {
        ...eventPayload,
        integrityHash: createReleaseEventIntegrityHash(eventPayload)
      };
      const nextState: CourseResultReleaseState = {
        tenantId: context.tenantId,
        courseOfferingId,
        status: decision === "REVOKE" ? "REVOKED" : "RELEASED",
        latestEventId: event.releaseEventId,
        snapshotId,
        sourceHash: snapshot.sourceHash,
        version: (state?.version ?? 0) + 1,
        updatedAt: occurredAt
      };
      if (state) {
        const changed = await this.resultReleaseStates.updateOne(
          { courseOfferingId, version: state.version, latestEventId: state.latestEventId },
          { $set: {
            status: nextState.status,
            latestEventId: nextState.latestEventId,
            snapshotId: nextState.snapshotId,
            sourceHash: nextState.sourceHash,
            version: nextState.version,
            updatedAt: nextState.updatedAt
          } },
          session
        );
        if (changed.modifiedCount !== 1) {
          throw new ConflictException("A competing result-release decision was committed; reload the release state.");
        }
      } else {
        await this.resultReleaseStates.insertOne(nextState, session);
      }
      await this.resultReleaseEvents.insertOne(event, session);
      await this.outbox.append({
        eventType: "academic.gradebook.course-results.release.transitioned",
        schemaVersion: 1,
        aggregateType: "course-result-release",
        aggregateId: event.releaseEventId,
        payload: {
          releaseEventId: event.releaseEventId,
          courseOfferingId,
          snapshotId,
          sourceHash: snapshot.sourceHash,
          decision,
          previousReleaseEventId: event.previousReleaseEventId ?? null,
          releaseVersion: nextState.version,
          actorSubjectId: context.subjectId,
          reason,
          integrityHash: event.integrityHash
        }
      }, session);
      return publicReleaseEvent(event);
    });
  }

  async getReleasedCourseResults(courseOfferingId: string): Promise<Record<string, unknown>> {
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async session => {
      await this.assertOfferingAccess(courseOfferingId, "academic.gradebook.course-results.released.read", session);
      const state = await this.resultReleaseStates.findOne({ courseOfferingId }, session);
      if (!state) {
        await this.outbox.append({
          eventType: "academic.gradebook.course-results.released.read",
          schemaVersion: 1,
          aggregateType: "course-offering",
          aggregateId: courseOfferingId,
          payload: { status: "NOT_RELEASED", actorSubjectId: context.subjectId }
        }, session);
        return { status: "NOT_RELEASED", courseOfferingId, releaseEventId: null, snapshot: null };
      }
      if (state.tenantId !== context.tenantId || !Number.isSafeInteger(state.version) || state.version < 1 ||
          !UUID.test(state.latestEventId) || !UUID.test(state.snapshotId) || !/^[a-f0-9]{64}$/.test(state.sourceHash)) {
        throw new ServiceUnavailableException("The course-result release state failed tenant or provenance validation.");
      }
      const event = await this.resultReleaseEvents.findOne({
        releaseEventId: state.latestEventId, courseOfferingId
      }, session);
      if (!event || event.tenantId !== context.tenantId || event.snapshotId !== state.snapshotId ||
          event.sourceHash !== state.sourceHash || !verifyReleaseEventIntegrity(event)) {
        throw new ServiceUnavailableException("The current result-release state references invalid decision evidence.");
      }
      if (state.status === "REVOKED") {
        if (event.eventType !== "REVOKE") throw new ServiceUnavailableException("The revoked release state does not reference a revocation event.");
        await this.outbox.append({
          eventType: "academic.gradebook.course-results.released.read",
          schemaVersion: 1,
          aggregateType: "course-offering",
          aggregateId: courseOfferingId,
          payload: { status: "REVOKED", releaseEventId: event.releaseEventId, actorSubjectId: context.subjectId }
        }, session);
        return { status: "REVOKED", courseOfferingId, releaseEventId: event.releaseEventId, snapshot: null };
      }
      if (state.status !== "RELEASED" || !["RELEASE", "SUPERSEDE"].includes(event.eventType)) {
        throw new ServiceUnavailableException("The current result-release state has an unsupported status or event.");
      }
      const snapshot = await this.resultSnapshots.findOne({ snapshotId: state.snapshotId, courseOfferingId }, session);
      if (!snapshot) throw new ServiceUnavailableException("The effective course-result release references a missing snapshot.");
      this.verifySnapshotIntegrity(snapshot);
      if (snapshot.sourceHash !== state.sourceHash) {
        throw new ServiceUnavailableException("The effective course-result release does not match its immutable snapshot.");
      }
      await this.outbox.append({
        eventType: "academic.gradebook.course-results.released.read",
        schemaVersion: 1,
        aggregateType: "course-offering",
        aggregateId: courseOfferingId,
        payload: { status: "RELEASED", releaseEventId: event.releaseEventId, actorSubjectId: context.subjectId }
      }, session);
      return {
        status: "RELEASED",
        courseOfferingId,
        releaseEventId: event.releaseEventId,
        releaseVersion: state.version,
        releasedAt: event.occurredAt,
        releasedBy: event.actorSubjectId,
        snapshot: this.publicSnapshot(snapshot)
      };
    });
  }

  async listCourseResultReleaseHistory(courseOfferingId: string, cursor?: string): Promise<{
    items: Array<Record<string, unknown>>;
    limit: 50;
    hasMore: boolean;
    nextCursor: string | null;
  }> {
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async session => {
      await this.assertOfferingAccess(courseOfferingId, "academic.gradebook.course-results.released.read", session);
      const filter: Filter<CourseResultReleaseEvent> = { courseOfferingId };
      let anchor: CourseResultReleaseEvent | null = null;
      if (cursor !== undefined) {
        if (!UUID.test(cursor)) throw new BadRequestException("A valid result-release history cursor is required.");
        anchor = await this.resultReleaseEvents.findOne({ releaseEventId: cursor, courseOfferingId }, session);
        if (!anchor) throw new BadRequestException("The result-release history cursor is invalid or expired.");
        if (!verifyReleaseEventIntegrity(anchor)) {
          throw new ServiceUnavailableException("The result-release history cursor anchor failed integrity verification.");
        }
        filter.$or = [
          { occurredAt: { $lt: anchor.occurredAt } },
          { occurredAt: anchor.occurredAt, releaseEventId: { $lt: cursor } }
        ];
      }
      const events = await this.resultReleaseEvents.find(filter, session)
        .sort({ occurredAt: -1, releaseEventId: -1 }).limit(51).toArray();
      for (const event of events) {
        if (event.tenantId !== context.tenantId || event.courseOfferingId !== courseOfferingId ||
            !verifyReleaseEventIntegrity(event)) {
          throw new ServiceUnavailableException("Result-release history contains an event that failed provenance or integrity verification.");
        }
      }
      if (anchor && anchor.previousReleaseEventId !== events[0]?.releaseEventId) {
        throw new ServiceUnavailableException("Result-release history does not continue the cursor event chain.");
      }
      for (let index = 0; index < events.length - 1; index += 1) {
        if (events[index].previousReleaseEventId !== events[index + 1].releaseEventId) {
          throw new ServiceUnavailableException("Result-release history contains a broken or reordered event chain.");
        }
      }
      if (events.length <= 50 && events[events.length - 1]?.previousReleaseEventId) {
        throw new ServiceUnavailableException("Result-release history ends before its linked predecessor event.");
      }
      const hasMore = events.length > 50;
      const page = events.slice(0, 50);
      await this.outbox.append({
        eventType: "academic.gradebook.course-results.release-history.read",
        schemaVersion: 1,
        aggregateType: "course-offering",
        aggregateId: courseOfferingId,
        payload: { releaseEventCount: page.length, actorSubjectId: context.subjectId }
      }, session);
      return {
        items: page.map(event => ({
          releaseEventId: event.releaseEventId,
          courseOfferingId: event.courseOfferingId,
          snapshotId: event.snapshotId,
          sourceHash: event.sourceHash,
          eventType: event.eventType,
          ...(event.previousReleaseEventId ? { previousReleaseEventId: event.previousReleaseEventId } : {}),
          idempotencyKey: event.idempotencyKey,
          actorSubjectId: event.actorSubjectId,
          reason: event.reason,
          occurredAt: event.occurredAt,
          integrityHash: event.integrityHash
        })),
        limit: 50 as const,
        hasMore,
        nextCursor: hasMore ? page[page.length - 1].releaseEventId : null
      };
    });
  }

  async createStudentIdentityLink(studentResourceId: string, input: { subjectId?: unknown }): Promise<Record<string, unknown>> {
    if (!input || typeof input !== "object" || Array.isArray(input) ||
        Object.keys(input).some(key => key !== "subjectId")) {
      throw new BadRequestException("Student identity-link requests contain unsupported properties.");
    }
    const subjectId = typeof input.subjectId === "string" ? input.subjectId.trim() : "";
    if (!IDENTIFIER.test(subjectId)) throw new BadRequestException("A valid target account subject is required.");
    const student = await this.assertStudentResourceAccess(studentResourceId, "academic.records.student-identity.link");
    const context = this.tenantContext.require();
    const linkedAt = new Date();
    try {
      return await this.mongo.withTransaction(async session => {
        const membership = await this.tenantMemberships.findOne({ subjectId, status: "active" }, session);
        if (!membership || membership.tenantId !== context.tenantId ||
            !Array.isArray(membership.roles) || !membership.roles.includes("student")) {
          throw new NotFoundException("An active student tenant membership was not found.");
        }
        const existing = await this.studentIdentityLinks.find({
          $or: [{ subjectId, status: "ACTIVE" }, { studentResourceId: student.resourceId, status: "ACTIVE" }]
        }, session).limit(2).toArray();
        if (existing.length) throw new ConflictException("The account or student record already has an active identity link.");
        const link: StudentIdentityLinkDocument = {
          tenantId: context.tenantId,
          subjectId,
          studentResourceId: student.resourceId,
          status: "ACTIVE",
          linkedAt,
          linkedBy: context.subjectId
        };
        await this.studentIdentityLinks.insertOne(link, session);
        await this.outbox.append({
          eventType: "academic.records.student-identity.linked",
          schemaVersion: 1,
          aggregateType: "student-identity-link",
          aggregateId: student.resourceId,
          payload: { studentResourceId: student.resourceId, subjectId, actorSubjectId: context.subjectId }
        }, session);
        return { studentResourceId: student.resourceId, subjectId, status: "ACTIVE", linkedAt };
      });
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && (error as { code?: unknown }).code === 11000) {
        throw new ConflictException("The account or student record already has an active identity link.");
      }
      throw error;
    }
  }

  async revokeStudentIdentityLink(studentResourceId: string, input: { subjectId?: unknown; reason?: unknown }): Promise<Record<string, unknown>> {
    if (!input || typeof input !== "object" || Array.isArray(input) ||
        Object.keys(input).some(key => !["subjectId", "reason"].includes(key))) {
      throw new BadRequestException("Student identity-link revocation requests contain unsupported properties.");
    }
    const subjectId = typeof input.subjectId === "string" ? input.subjectId.trim() : "";
    const reason = typeof input.reason === "string" ? input.reason.trim() : "";
    if (!IDENTIFIER.test(subjectId) || reason.length < 5 || reason.length > 500) {
      throw new BadRequestException("A valid target account subject and bounded revocation reason are required.");
    }
    const student = await this.assertStudentResourceAccess(studentResourceId, "academic.records.student-identity.revoke");
    const context = this.tenantContext.require();
    const revokedAt = new Date();
    return this.mongo.withTransaction(async session => {
      const result = await this.studentIdentityLinks.updateOne(
        { subjectId, studentResourceId: student.resourceId, status: "ACTIVE" },
        { $set: {
          status: "REVOKED",
          revokedAt,
          revokedBy: context.subjectId,
          revocationReason: reason
        } },
        session
      );
      if (result.modifiedCount !== 1) throw new NotFoundException("The active student identity link was not found.");
      await this.outbox.append({
        eventType: "academic.records.student-identity.revoked",
        schemaVersion: 1,
        aggregateType: "student-identity-link",
        aggregateId: student.resourceId,
        payload: { studentResourceId: student.resourceId, subjectId, actorSubjectId: context.subjectId, reason }
      }, session);
      return { studentResourceId: student.resourceId, subjectId, status: "REVOKED", revokedAt, revokedBy: context.subjectId };
    });
  }

  async listMyStudentReleasedResultHistory(cursor?: string): Promise<Record<string, unknown>> {
    const context = this.tenantContext.require();
    if (!context.principal?.roles?.includes("student")) {
      throw new ForbiddenException("An active student tenant membership is required.");
    }
    return this.readStudentResultHistory(null, cursor, true, undefined, context.subjectId);
  }

  async listStudentResultHistory(studentResourceId: string, cursor?: string): Promise<Record<string, unknown>> {
    return this.readStudentResultHistory(
      studentResourceId, cursor, false, "academic.records.student-result-history.read"
    );
  }

  async listStudentReleasedResultHistory(studentResourceId: string, cursor?: string): Promise<Record<string, unknown>> {
    return this.readStudentResultHistory(
      studentResourceId, cursor, true, "academic.records.student-released-results.read"
    );
  }

  private async assertStudentResourceAccess(studentResourceId: string, permission: string, session?: ClientSession): Promise<InstitutionalResourceDocument> {
    if (!IDENTIFIER.test(studentResourceId)) throw new BadRequestException("A valid student resource identifier is required.");
    const student = await this.institutionalResources.findOne({
      resourceType: "student", resourceId: studentResourceId, status: "active"
    }, session);
    if (!student) throw new NotFoundException("An active student record was not found in this tenant.");
    this.authorization.assertCurrentAllowed(
      { type: "student", id: student.resourceId, tenantId: student.tenantId, attributes: { status: student.status } },
      permission,
      { requiredPermissions: [permission], conditions: [{ path: "resource.attributes.status", operator: "equals", value: "active" }] }
    );
    return student;
  }

  private async readStudentResultHistory(
    studentResourceId: string | null,
    cursor: string | undefined,
    releasedOnly: boolean,
    permission?: string,
    selfSubjectId?: string
  ): Promise<Record<string, unknown>> {
    const context = this.tenantContext.require();
    if (cursor !== undefined && !UUID.test(cursor)) throw new BadRequestException("A valid student academic-history cursor is required.");
    return this.mongo.withTransaction(async session => {
      let targetStudentResourceId = studentResourceId;
      if (selfSubjectId) {
        const membership = await this.tenantMemberships.findOne({
          subjectId: selfSubjectId, status: "active"
        }, session);
        if (!membership || membership.tenantId !== context.tenantId ||
            !Array.isArray(membership.roles) || !membership.roles.includes("student")) {
          throw new ForbiddenException("The authenticated account does not have an active student membership in this tenant.");
        }
        const links = await this.studentIdentityLinks.find({
          subjectId: selfSubjectId, status: "ACTIVE"
        }, session).limit(2).toArray();
        if (links.length === 0) throw new NotFoundException("No active student identity is linked to this tenant membership.");
        if (links.length !== 1 || links[0].tenantId !== context.tenantId ||
            links[0].subjectId !== selfSubjectId || !UUID.test(links[0].studentResourceId) ||
            !(links[0].linkedAt instanceof Date) || !Number.isFinite(links[0].linkedAt.getTime()) ||
            !IDENTIFIER.test(links[0].linkedBy)) {
          throw new ServiceUnavailableException("The active student identity link is ambiguous or invalid.");
        }
        targetStudentResourceId = links[0].studentResourceId;
        permission = "academic.records.student-released-results.self.read";
      }
      if (!targetStudentResourceId || !permission) {
        throw new BadRequestException("A verified student record and academic-history permission are required.");
      }
      await this.assertStudentResourceAccess(targetStudentResourceId, permission, session);

      const enrollments = await this.institutionalResources.find({
        resourceType: "enrollment", studentResourceId: targetStudentResourceId
      }, session).sort({ resourceId: 1 }).limit(2000).toArray();
      const enrollmentIds = [...new Set(enrollments.map(enrollment => enrollment.resourceId))];
      if (enrollmentIds.length === 0) {
        await this.outbox.append({
          eventType: releasedOnly ? "academic.records.student-released-results.read" : "academic.records.student-result-history.read",
          schemaVersion: 1,
          aggregateType: "student-record",
          aggregateId: targetStudentResourceId,
          payload: { resultCount: 0, actorSubjectId: context.subjectId }
        }, session);
        return { items: [], limit: 100, hasMore: false, nextCursor: null };
      }

      const filter: Filter<AcademicResultSnapshotDocument> = { "items.enrollmentId": { $in: enrollmentIds } };
      if (cursor !== undefined) {
        const anchor = await this.resultSnapshots.findOne({
          snapshotId: cursor, "items.enrollmentId": { $in: enrollmentIds }
        }, session);
        if (!anchor) throw new BadRequestException("The student academic-history cursor is invalid or expired.");
        this.verifySnapshotIntegrity(anchor);
        filter.$or = [
          { createdAt: { $lt: anchor.createdAt } },
          { createdAt: anchor.createdAt, snapshotId: { $lt: cursor } }
        ];
      }
      const rows = await this.resultSnapshots.find(filter, session)
        .sort({ createdAt: -1, snapshotId: -1 }).limit(101).toArray();
      const page = rows.slice(0, 100);
      const releaseStates = new Map<string, CourseResultReleaseState>();
      const releaseEvents = new Map<string, CourseResultReleaseEvent>();
      if (releasedOnly && page.length) {
        const offeringIds = [...new Set(page.map(row => row.courseOfferingId))];
        const states = await this.resultReleaseStates.find({ courseOfferingId: { $in: offeringIds } }, session)
          .limit(2000).toArray();
        for (const state of states) releaseStates.set(state.courseOfferingId, state);
        const eventIds = [...new Set(states.filter(state => state.status === "RELEASED").map(state => state.latestEventId))];
        if (eventIds.length) {
          const events = await this.resultReleaseEvents.find({ releaseEventId: { $in: eventIds } }, session)
            .limit(2000).toArray();
          for (const event of events) releaseEvents.set(event.releaseEventId, event);
        }
      }

      const items: Array<Record<string, unknown>> = [];
      for (const snapshot of page) {
        this.verifySnapshotIntegrity(snapshot);
        const ownResults = snapshot.items.filter(item => enrollmentIds.includes(item.enrollmentId)).map(item => {
          const safe = { ...item } as Record<string, unknown>;
          delete safe.studentResourceId;
          return safe;
        });
        if (ownResults.length === 0) continue;
        let release: Record<string, unknown> | undefined;
        if (releasedOnly) {
          const state = releaseStates.get(snapshot.courseOfferingId);
          if (!state || state.status === "REVOKED" || state.snapshotId !== snapshot.snapshotId ||
              state.sourceHash !== snapshot.sourceHash) continue;
          if (state.tenantId !== context.tenantId || !Number.isSafeInteger(state.version) || state.version < 1 ||
              !UUID.test(state.latestEventId) || !(state.updatedAt instanceof Date) ||
              !Number.isFinite(state.updatedAt.getTime())) {
            throw new ServiceUnavailableException("The student result-release state failed provenance validation.");
          }
          const event = releaseEvents.get(state.latestEventId);
          if (!event || event.tenantId !== context.tenantId || event.courseOfferingId !== snapshot.courseOfferingId ||
              event.snapshotId !== snapshot.snapshotId || event.sourceHash !== snapshot.sourceHash ||
              !["RELEASE", "SUPERSEDE"].includes(event.eventType) || !verifyReleaseEventIntegrity(event)) {
            throw new ServiceUnavailableException("The student result release failed its decision-evidence integrity check.");
          }
          release = {
            releaseEventId: event.releaseEventId,
            releaseVersion: state.version,
            releasedAt: event.occurredAt
          };
        }
        items.push({
          snapshotId: snapshot.snapshotId,
          courseOfferingId: snapshot.courseOfferingId,
          assessmentIds: snapshot.assessmentIds,
          assessmentCount: snapshot.assessmentCount,
          gradingScheme: snapshot.gradingScheme,
          items: ownResults,
          createdAt: snapshot.createdAt,
          sourceHash: snapshot.sourceHash,
          ...(release ? { release } : {})
        });
      }
      const hasMore = rows.length > 100;
      await this.outbox.append({
        eventType: releasedOnly ? "academic.records.student-released-results.read" : "academic.records.student-result-history.read",
        schemaVersion: 1,
        aggregateType: "student-record",
        aggregateId: targetStudentResourceId,
        payload: { resultCount: items.length, hasMore, actorSubjectId: context.subjectId }
      }, session);
      return {
        items,
        limit: 100,
        hasMore,
        nextCursor: hasMore ? page[page.length - 1].snapshotId : null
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
      if (typeof input.dueAt !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(input.dueAt) || !Number.isFinite(Date.parse(input.dueAt)) || new Date(input.dueAt).toISOString() !== input.dueAt) {
        throw new BadRequestException("Assessment dueAt must be a canonical UTC ISO date-time.");
      }
      dueAt = new Date(input.dueAt);
    }

    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async (session) => {
      const offering = await this.assertOfferingAccess(courseOfferingId, "academic.gradebook.assessment.create", session);
      const termReference = typeof offering.academicTermId === "string" ? offering.academicTermId : "";
      const separator = termReference.indexOf(":");
      if (separator < 1 || separator === termReference.length - 1) {
        throw new ConflictException("The course offering has no valid academic-term reference for assessment registration.");
      }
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
      await this.termDependencies.register({
        calendarId: termReference.slice(0, separator),
        termCode: termReference.slice(separator + 1),
        dependencyType: "assessment",
        dependencyId: assessment._id
      }, session);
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
