import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { types as utilTypes } from "node:util";
import { MongoService } from "../database/mongo.service";
import { AuthorizationService } from "../authorization/authorization.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollection, TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { AcademicCourseOfferingDocument } from "../academic/course-offering.types";
import { AcademicCalendarDocument } from "../academic/calendar.types";
import { AcademicCalendarPolicyDocument } from "../academic/policies/calendar-policy.types";
import { AcademicTermDependencyService } from "../academic/academic-term-dependency.service";
import { evaluateAttendanceRecording } from "./attendance-policy";
import type { AttendanceStatus } from "./attendance-policy";
import { AttendanceCorrectionDocument, AttendanceRecordDocument, AttendanceSessionDocument, CreateAttendanceSessionInput } from "./attendance.types";

interface InstitutionalResource extends TenantOwnedDocument {
  _id: string; resourceType: string; resourceId: string; status: string;
  parentResourceId?: string; studentResourceId?: string;
}
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (value: unknown): value is string => typeof value === "string" && UUID.test(value);
const STATUSES: readonly AttendanceStatus[] = ["present", "late", "absent", "excused"];

function strictInput(value: unknown, allowed: readonly string[], label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) || utilTypes.isProxy(value)) {
    throw new BadRequestException(label + " must be a plain, non-proxy data object.");
  }
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) throw new Error("invalid prototype");
    const keys = Reflect.ownKeys(value);
    if (keys.some(key => typeof key !== "string" || !allowed.includes(key))) throw new Error("unsupported key");
    const snapshot: Record<string, unknown> = Object.create(null);
    for (const key of keys as string[]) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) {
        throw new Error("accessor or non-enumerable property");
      }
      snapshot[key] = descriptor.value;
    }
    return snapshot;
  } catch {
    throw new BadRequestException(label + " must contain only supported own data properties.");
  }
}

@Injectable()
export class AttendanceService {
  constructor(
    private readonly mongo: MongoService,
    private readonly tenant: TenantContextService,
    private readonly authorization: AuthorizationService,
    private readonly outbox: OutboxWriter,
    private readonly collections: TenantMongoCollectionFactory,
    private readonly termDependencies: AcademicTermDependencyService
  ) {}

  private get sessions(): TenantMongoCollection<AttendanceSessionDocument> {
    return this.collections.forCollection("learning_attendance_sessions");
  }
  private get records(): TenantMongoCollection<AttendanceRecordDocument> {
    return this.collections.forCollection("learning_attendance_records");
  }
  private get corrections(): TenantMongoCollection<AttendanceCorrectionDocument> {
    return this.collections.forCollection("learning_attendance_corrections");
  }
  private get offerings(): TenantMongoCollection<AcademicCourseOfferingDocument> {
    return this.collections.forCollection("academic_course_offerings");
  }
  private get calendars(): TenantMongoCollection<AcademicCalendarDocument> {
    return this.collections.forCollection("academic_calendars");
  }
  private get calendarPolicies(): TenantMongoCollection<AcademicCalendarPolicyDocument> {
    return this.collections.forCollection("academic_calendar_policies");
  }
  private get resources(): TenantMongoCollection<InstitutionalResource> {
    return this.collections.forCollection("tenant_resource_registry");
  }

  private authorize(permission: string, resourceType: string, id: string): void {
    const context = this.tenant.require();
    this.authorization.assertCurrentAllowed(
      { type: resourceType, id, tenantId: context.tenantId },
      permission,
      { requiredPermissions: [permission] }
    );
  }
  private safeSession(session: AttendanceSessionDocument) {
    return {
      _id: session._id, courseOfferingId: session.courseOfferingId, calendarId: session.calendarId,
      termCode: session.termCode, title: session.title, startsAt: session.startsAt.toISOString(),
      endsAt: session.endsAt.toISOString(), status: session.status, revision: session.revision,
      createdBy: session.createdBy, updatedBy: session.updatedBy,
      createdAt: session.createdAt.toISOString(), updatedAt: session.updatedAt.toISOString(),
      ...(session.closedAt ? { closedAt: session.closedAt.toISOString() } : {}),
      ...(session.cancelledAt ? { cancelledAt: session.cancelledAt.toISOString() } : {}),
      ...(session.cancellationReason ? { cancellationReason: session.cancellationReason } : {})
    };
  }
  private safeRecord(record: AttendanceRecordDocument) {
    return {
      _id: record._id, sessionId: record.sessionId, courseOfferingId: record.courseOfferingId,
      enrollmentId: record.enrollmentId, studentResourceId: record.studentResourceId,
      status: record.status, revision: record.revision, recordedBy: record.recordedBy,
      recordedAt: record.recordedAt.toISOString(), updatedAt: record.updatedAt.toISOString(),
      ...(record.reason ? { reason: record.reason } : {})
    };
  }
  private parseTermReference(value: string): { calendarId: string; termCode: string } {
    if (typeof value !== "string") throw new ConflictException("The course offering academic-term reference is invalid.");
    const separator = value.indexOf(":");
    if (separator < 1 || separator === value.length - 1) throw new ConflictException("The course offering academic-term reference is invalid.");
    const calendarId = value.slice(0, separator);
    const termCode = value.slice(separator + 1);
    if (!ID.test(calendarId) || !/^[A-Z0-9_-]{1,24}$/.test(termCode)) throw new ConflictException("The course offering academic-term reference is invalid.");
    return { calendarId, termCode };
  }
  private localDayOrdinal(value: Date, timezone: string): number {
    if (!(value instanceof Date) || !Number.isFinite(value.getTime())) {
      throw new ConflictException("The academic calendar contains an invalid date.");
    }
    const parts = new Intl.DateTimeFormat("en", {
      timeZone: timezone, year: "numeric", month: "numeric", day: "numeric"
    }).formatToParts(value);
    const part = (type: "year" | "month" | "day") =>
      Number(parts.find(entry => entry.type === type)?.value);
    const year = part("year");
    const month = part("month");
    const day = part("day");
    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day) ||
      month < 1 || month > 12 || day < 1 || day > 31) {
      throw new ConflictException("The academic calendar timezone or date is invalid.");
    }
    return Date.UTC(year, month - 1, day) / 86400000;
  }

  private async assertSessionCalendarWindow(
    calendarId: string,
    termCode: string,
    startsAt: Date,
    endsAt: Date,
    session: import("mongodb").ClientSession
  ): Promise<void> {
    const calendar = await this.calendars.findOne({ _id: calendarId }, session);
    if (!calendar || calendar.status !== "published") {
      throw new ConflictException("Attendance requires a published academic calendar.");
    }
    const term = calendar.terms.find(candidate => candidate.code === termCode);
    if (!term || (term.status !== "scheduled" && term.status !== "active")) {
      throw new ConflictException("Attendance can only be scheduled within a scheduled or active academic term.");
    }
    let sessionStartDay: number;
    let sessionEndDay: number;
    let termStartDay: number;
    let termEndDay: number;
    try {
      sessionStartDay = this.localDayOrdinal(startsAt, calendar.timezone);
      sessionEndDay = this.localDayOrdinal(endsAt, calendar.timezone);
      termStartDay = this.localDayOrdinal(term.startDate, calendar.timezone);
      termEndDay = this.localDayOrdinal(term.endDate, calendar.timezone);
    } catch {
      throw new ConflictException("The academic calendar timezone or term dates are invalid.");
    }
    if (sessionStartDay < termStartDay || sessionEndDay > termEndDay) {
      throw new ConflictException("Attendance sessions must fall entirely within their academic term.");
    }

    if (!calendar.policyRef) return;
    const policy = await this.calendarPolicies.findOne({ _id: calendar.policyRef.policyId }, session);
    if (!policy || policy.policyCode !== calendar.policyRef.policyCode ||
      policy.version !== calendar.policyRef.version || policy.timezone !== calendar.timezone ||
      (policy.status !== "published" && policy.status !== "retired")) {
      throw new ConflictException("The academic calendar's pinned date policy is unavailable or inconsistent.");
    }
    for (const holiday of policy.holidays) {
      let holidayStartDay: number;
      let holidayEndDay: number;
      try {
        holidayStartDay = this.localDayOrdinal(holiday.startDate, calendar.timezone);
        holidayEndDay = this.localDayOrdinal(holiday.endDate, calendar.timezone);
      } catch {
        throw new ConflictException("The pinned academic calendar policy contains an invalid holiday date.");
      }
      if (holidayStartDay > holidayEndDay) {
        throw new ConflictException("The pinned academic calendar policy contains an invalid holiday range.");
      }
      if (sessionStartDay <= holidayEndDay && sessionEndDay >= holidayStartDay) {
        throw new ConflictException("Attendance sessions cannot be scheduled during an institutional holiday.");
      }
    }
  }

  private expectedTimestamp(value: unknown): Date {
    if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) throw new BadRequestException("A valid expectedUpdatedAt timestamp is required.");
    const date = new Date(value);
    if (date.toISOString() !== value) throw new BadRequestException("expectedUpdatedAt must be a canonical ISO timestamp.");
    return date;
  }
  private snapshotCreate(input: unknown): CreateAttendanceSessionInput {
    const value = strictInput(input, ["courseOfferingId", "title", "startsAt", "endsAt"], "Attendance session input");
    if (Object.keys(value).length !== 4) throw new BadRequestException("Attendance session input must include every required property.");
    if (typeof value.courseOfferingId !== "string" || !ID.test(value.courseOfferingId) ||
      typeof value.title !== "string" || value.title.trim().length < 2 || value.title.trim().length > 160 ||
      typeof value.startsAt !== "string" || !Number.isFinite(Date.parse(value.startsAt)) ||
      typeof value.endsAt !== "string" || !Number.isFinite(Date.parse(value.endsAt))) {
      throw new BadRequestException("A course offering, title and valid session date range are required.");
    }
    const startsAt = new Date(value.startsAt);
    const endsAt = new Date(value.endsAt);
    if (startsAt.toISOString() !== value.startsAt || endsAt.toISOString() !== value.endsAt ||
      endsAt.getTime() <= startsAt.getTime()) throw new BadRequestException("Attendance session dates must be canonical ISO timestamps with end after start.");
    return { courseOfferingId: value.courseOfferingId, title: value.title.trim(), startsAt: value.startsAt, endsAt: value.endsAt };
  }

  async createSession(input: unknown) {
    const value = this.snapshotCreate(input);
    const context = this.tenant.require();
    this.authorize("attendance.session.manage", "attendance-session", value.courseOfferingId);
    return this.mongo.withTransaction(async session => {
      const offering = await this.offerings.findOne({ _id: value.courseOfferingId, status: "active" }, session);
      if (!offering) throw new NotFoundException("An active course offering in this tenant is required.");
      const { calendarId, termCode } = this.parseTermReference(offering.academicTermId);
      const startsAt = new Date(value.startsAt);
      const endsAt = new Date(value.endsAt);
      await this.assertSessionCalendarWindow(calendarId, termCode, startsAt, endsAt, session);
      const now = new Date();
      const document: AttendanceSessionDocument = {
        _id: randomUUID(), tenantId: context.tenantId, courseOfferingId: offering._id,
        calendarId, termCode, title: value.title, startsAt,
        endsAt, status: "scheduled", revision: 1,
        createdBy: context.subjectId, updatedBy: context.subjectId, createdAt: now, updatedAt: now
      };
      await this.sessions.insertOne(document, session);
      await this.termDependencies.register({ calendarId, termCode, dependencyType: "attendance", dependencyId: document._id }, session);
      await this.outbox.append({ eventType: "learning.attendance.session.created", schemaVersion: 1,
        aggregateType: "attendance-session", aggregateId: document._id,
        payload: { courseOfferingId: offering._id, calendarId, termCode, startsAt: document.startsAt.toISOString(), endsAt: document.endsAt.toISOString() } }, session);
      return this.safeSession(document);
    });
  }

  async listSessions(courseOfferingId?: string, limit = 100) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new BadRequestException("Attendance session limit must be between 1 and 100.");
    if (courseOfferingId !== undefined && (typeof courseOfferingId !== "string" || !ID.test(courseOfferingId))) throw new BadRequestException("A valid course offering identifier is required.");
    const context = this.tenant.require();
    this.authorize("attendance.session.read", "attendance-session-collection", courseOfferingId ?? context.tenantId);
    const filter = courseOfferingId ? { courseOfferingId } : {};
    const rows = await this.sessions.find(filter).sort({ startsAt: -1, _id: 1 }).limit(limit).toArray();
    return { items: rows.map(row => this.safeSession(row)), limit };
  }

  async openSession(sessionId: string, expectedUpdatedAt: string) {
    if (!isUuid(sessionId)) throw new BadRequestException("A valid attendance session identifier is required.");
    const expected = this.expectedTimestamp(expectedUpdatedAt);
    this.authorize("attendance.session.manage", "attendance-session", sessionId);
    return this.mongo.withTransaction(async session => {
      const current = await this.sessions.findOne({ _id: sessionId }, session);
      if (!current) throw new NotFoundException("Attendance session was not found.");
      if (current.status !== "scheduled") throw new ConflictException("Only scheduled attendance sessions can be opened.");
      if (current.updatedAt.getTime() !== expected.getTime()) throw new ConflictException("Attendance session changed; reload and retry.");
      const now = new Date();
      if (now < current.startsAt || now > current.endsAt) throw new ConflictException("Attendance can only be opened within the scheduled session window.");
      const updatedAt = new Date(Math.max(now.getTime(), current.updatedAt.getTime() + 1));
      const result = await this.sessions.updateOne({ _id: sessionId, status: "scheduled", updatedAt: current.updatedAt },
        { $set: { status: "open", updatedAt, updatedBy: this.tenant.require().subjectId }, $inc: { revision: 1 } }, session);
      if (result.modifiedCount !== 1) throw new ConflictException("Attendance session changed concurrently; reload and retry.");
      await this.outbox.append({ eventType: "learning.attendance.session.opened", schemaVersion: 1,
        aggregateType: "attendance-session", aggregateId: sessionId, payload: { courseOfferingId: current.courseOfferingId } }, session);
      return this.safeSession({ ...current, status: "open", revision: current.revision + 1, updatedAt, updatedBy: this.tenant.require().subjectId });
    });
  }

  async closeSession(sessionId: string, expectedUpdatedAt: string) {
    if (!isUuid(sessionId)) throw new BadRequestException("A valid attendance session identifier is required.");
    const expected = this.expectedTimestamp(expectedUpdatedAt);
    this.authorize("attendance.session.manage", "attendance-session", sessionId);
    return this.mongo.withTransaction(async session => {
      const current = await this.sessions.findOne({ _id: sessionId }, session);
      if (!current) throw new NotFoundException("Attendance session was not found.");
      if (current.status !== "open") throw new ConflictException("Only open attendance sessions can be closed.");
      if (current.updatedAt.getTime() !== expected.getTime()) throw new ConflictException("Attendance session changed; reload and retry.");
      const now = new Date();
      const updatedAt = new Date(Math.max(now.getTime(), current.updatedAt.getTime() + 1));
      const result = await this.sessions.updateOne({ _id: sessionId, status: "open", updatedAt: current.updatedAt },
        { $set: { status: "closed", closedAt: now, updatedAt, updatedBy: this.tenant.require().subjectId }, $inc: { revision: 1 } }, session);
      if (result.modifiedCount !== 1) throw new ConflictException("Attendance session changed concurrently; reload and retry.");
      await this.outbox.append({ eventType: "learning.attendance.session.closed", schemaVersion: 1,
        aggregateType: "attendance-session", aggregateId: sessionId, payload: { courseOfferingId: current.courseOfferingId } }, session);
      return this.safeSession({ ...current, status: "closed", closedAt: now, revision: current.revision + 1, updatedAt, updatedBy: this.tenant.require().subjectId });
    });
  }

  async cancelSession(sessionId: string, input: unknown) {
    if (!isUuid(sessionId)) throw new BadRequestException("A valid attendance session identifier is required.");
    const value = strictInput(input, ["reason", "expectedUpdatedAt"], "Cancellation input");
    if (Object.keys(value).length !== 2) throw new BadRequestException("Cancellation input must include a reason and expected timestamp.");
    const reason = value.reason;
    const expectedUpdatedAt = value.expectedUpdatedAt;
    if (typeof reason !== "string" || reason.trim().length < 10 || reason.trim().length > 500) throw new BadRequestException("A cancellation reason of 10–500 characters is required.");
    const expected = this.expectedTimestamp(expectedUpdatedAt);
    this.authorize("attendance.session.manage", "attendance-session", sessionId);
    return this.mongo.withTransaction(async session => {
      const current = await this.sessions.findOne({ _id: sessionId }, session);
      if (!current) throw new NotFoundException("Attendance session was not found.");
      if (current.status !== "scheduled") throw new ConflictException("Only a scheduled attendance session without recorded attendance can be cancelled.");
      if (current.updatedAt.getTime() !== expected.getTime()) throw new ConflictException("Attendance session changed; reload and retry.");
      if (await this.records.countDocuments({ sessionId }, session) > 0) throw new ConflictException("A session with attendance records cannot be cancelled.");
      const now = new Date();
      const updatedAt = new Date(Math.max(now.getTime(), current.updatedAt.getTime() + 1));
      const result = await this.sessions.updateOne({ _id: sessionId, status: "scheduled", updatedAt: current.updatedAt },
        { $set: { status: "cancelled", cancelledAt: now, cancellationReason: reason.trim(), updatedAt, updatedBy: this.tenant.require().subjectId }, $inc: { revision: 1 } }, session);
      if (result.modifiedCount !== 1) throw new ConflictException("Attendance session changed concurrently; reload and retry.");
      await this.termDependencies.releaseIfRegistered({ calendarId: current.calendarId, termCode: current.termCode,
        dependencyType: "attendance", dependencyId: current._id }, session);
      await this.outbox.append({ eventType: "learning.attendance.session.cancelled", schemaVersion: 1,
        aggregateType: "attendance-session", aggregateId: sessionId, payload: { courseOfferingId: current.courseOfferingId, reason: reason.trim() } }, session);
      return this.safeSession({ ...current, status: "cancelled", cancelledAt: now, cancellationReason: reason.trim(), revision: current.revision + 1, updatedAt, updatedBy: this.tenant.require().subjectId });
    });
  }

  async recordAttendance(sessionId: string, input: unknown) {
    if (!isUuid(sessionId)) throw new BadRequestException("A valid attendance session identifier is required.");
    const value = strictInput(input, ["enrollmentId", "status", "expectedRevision", "reason"], "Attendance record input");
    const enrollmentId = value.enrollmentId;
    const requestedStatus = value.status;
    if (typeof enrollmentId !== "string" || !ID.test(enrollmentId) ||
      typeof requestedStatus !== "string" || !STATUSES.includes(requestedStatus as AttendanceStatus) ||
      (value.expectedRevision !== undefined && (typeof value.expectedRevision !== "number" || !Number.isSafeInteger(value.expectedRevision) || value.expectedRevision < 0)) ||
      (value.reason !== undefined && typeof value.reason !== "string")) {
      throw new BadRequestException("A valid enrollment and attendance status are required.");
    }
    this.authorize("attendance.mark", "attendance-session", sessionId);
    return this.mongo.withTransaction(async session => {
      const current = await this.sessions.findOne({ _id: sessionId }, session);
      if (!current) throw new NotFoundException("Attendance session was not found.");
      const enrollment = await this.resources.findOne({ resourceType: "enrollment", resourceId: enrollmentId,
        parentResourceId: current.courseOfferingId, status: "active" }, session);
      if (!enrollment || typeof enrollment.studentResourceId !== "string" || !ID.test(enrollment.studentResourceId)) {
        throw new NotFoundException("An active enrollment in this course offering is required.");
      }
      const existing = await this.records.findOne({ sessionId, enrollmentId }, session);
      const principal = this.tenant.require().principal;
      const decision = evaluateAttendanceRecording({
        sessionState: current.status, sessionStartsAt: current.startsAt, sessionEndsAt: current.endsAt,
        now: new Date(), requestedStatus: requestedStatus as AttendanceStatus,
        ...(existing ? { existingStatus: existing.status, actualRevision: existing.revision } : {}),
        ...(value.expectedRevision === undefined ? {} : { expectedRevision: value.expectedRevision as number }),
        actorPermissions: principal?.permissions ?? [],
        ...(value.reason === undefined ? {} : { reason: value.reason as string })
      });
      if (!decision.allowed) {
        if (decision.code === "REVISION_CONFLICT") throw new ConflictException("Attendance record changed; reload and retry.");
        if (decision.code === "INVALID_INPUT" || decision.code === "CORRECTION_REASON_REQUIRED") throw new BadRequestException("Attendance correction requires a valid revision and a reason of 10–500 characters.");
        throw new ConflictException("Attendance policy denied this operation: " + decision.code);
      }
      if (decision.action === "unchanged" && existing) return this.safeRecord(existing);
      const now = new Date();
      const context = this.tenant.require();
      if (!existing) {
        const document: AttendanceRecordDocument = {
          _id: randomUUID(), tenantId: context.tenantId, sessionId, courseOfferingId: current.courseOfferingId,
          enrollmentId, studentResourceId: enrollment.studentResourceId,
          status: decision.status, revision: 1, recordedBy: context.subjectId, recordedAt: now, updatedAt: now
        };
        try {
          await this.records.insertOne(document, session);
        } catch (error) {
          if ((error as { code?: number }).code === 11000) throw new ConflictException("Attendance was recorded concurrently; reload the session roster.");
          throw error;
        }
        await this.outbox.append({ eventType: "learning.attendance.recorded", schemaVersion: 1,
          aggregateType: "attendance-record", aggregateId: document._id,
          payload: { sessionId, courseOfferingId: current.courseOfferingId, enrollmentId, status: decision.status } }, session);
        return this.safeRecord(document);
      }
      if (typeof value.expectedRevision !== "number" || value.expectedRevision !== existing.revision) {
        throw new ConflictException("Attendance record revision is required and must match the current revision.");
      }
      // MongoDB BSON int fields are signed 32-bit; fail explicitly before an update can overflow the schema.
      if (existing.revision >= 2147483647) {
        throw new ConflictException("Attendance record revision is exhausted; create a new attendance record lifecycle rather than overflowing the persisted revision.");
      }
      const reason = typeof value.reason === "string" ? value.reason.trim() : "";
      const updatedAt = new Date(Math.max(now.getTime(), existing.updatedAt.getTime() + 1));
      // Preserve an append-only before/after record in the same transaction as the mutable current-state update.
      // If either write fails, the transaction rolls both writes back.
      const correction: AttendanceCorrectionDocument = {
        _id: randomUUID(), tenantId: context.tenantId, attendanceRecordId: existing._id,
        sessionId, courseOfferingId: current.courseOfferingId, enrollmentId,
        studentResourceId: existing.studentResourceId, fromStatus: existing.status,
        toStatus: decision.status, fromRevision: existing.revision,
        toRevision: existing.revision + 1, reason, changedBy: context.subjectId, changedAt: now
      };
      await this.corrections.insertOne(correction, session);
      const result = await this.records.updateOne({ _id: existing._id, revision: existing.revision },
        { $set: { status: decision.status, revision: existing.revision + 1, recordedBy: context.subjectId,
          recordedAt: now, updatedAt, reason }, }, session);
      if (result.modifiedCount !== 1) throw new ConflictException("Attendance record changed concurrently; reload and retry.");
      await this.outbox.append({ eventType: "learning.attendance.corrected", schemaVersion: 1,
        aggregateType: "attendance-record", aggregateId: existing._id,
        payload: { sessionId, courseOfferingId: current.courseOfferingId, enrollmentId, status: decision.status, reason } }, session);
      return this.safeRecord({ ...existing, status: decision.status, revision: existing.revision + 1, recordedBy: context.subjectId, recordedAt: now, updatedAt, reason });
    });
  }

  async listRecords(sessionId: string, limit = 200) {
    if (!isUuid(sessionId) || !Number.isInteger(limit) || limit < 1 || limit > 500) throw new BadRequestException("A valid session identifier and limit between 1 and 500 are required.");
    this.authorize("attendance.read", "attendance-session", sessionId);
    const rows = await this.records.find({ sessionId }).sort({ enrollmentId: 1, _id: 1 }).limit(limit).toArray();
    return { items: rows.map(row => this.safeRecord(row)), limit };
  }
}
