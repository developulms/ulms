import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { Filter } from "mongodb";
import { AuthorizationService } from "../authorization/authorization.service";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollection, TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { AcademicTermDependencyService } from "../academic/academic-term-dependency.service";
import { AcademicCalendarDocument } from "../academic/calendar.types";
import {
  FeeScheduleDocument, FeeScheduleInput, FeeScheduleScope,
  FeeScheduleVersionDocument, FeeScheduleAuditDocument, FeeScheduleAuditAction, UpdateFeeScheduleInput
} from "./finance.types";
import {
  validateCreateFeeSchedule, validateFeeScheduleLifecycle, validateUpdateFeeSchedule
} from "./finance.validation";

interface InstitutionalResource extends TenantOwnedDocument {
  _id: string; resourceType: string; resourceId: string; status: string;
}
interface FeeScheduleScopeGuard extends TenantOwnedDocument {
  _id: string; scopeKey: string; currency: string; revision: number; updatedAt: Date;
}
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

@Injectable()
export class FinanceService {
  constructor(
    private readonly mongo: MongoService,
    private readonly tenant: TenantContextService,
    private readonly authorization: AuthorizationService,
    private readonly outbox: OutboxWriter,
    private readonly collections: TenantMongoCollectionFactory,
    private readonly termDependencies: AcademicTermDependencyService
  ) {}

  private get schedules(): TenantMongoCollection<FeeScheduleDocument> {
    return this.collections.forCollection<FeeScheduleDocument>("finance_fee_schedules");
  }
  private get versions(): TenantMongoCollection<FeeScheduleVersionDocument> {
    return this.collections.forCollection<FeeScheduleVersionDocument>("finance_fee_schedule_versions");
  }
  private get resources(): TenantMongoCollection<InstitutionalResource> {
    return this.collections.forCollection<InstitutionalResource>("tenant_resource_registry");
  }
  private get calendars(): TenantMongoCollection<AcademicCalendarDocument> {
    return this.collections.forCollection<AcademicCalendarDocument>("academic_calendars");
  }
  private get scopeGuards(): TenantMongoCollection<FeeScheduleScopeGuard> {
    return this.collections.forCollection<FeeScheduleScopeGuard>("finance_fee_schedule_scope_guards");
  }
  private get audits(): TenantMongoCollection<FeeScheduleAuditDocument> {
    return this.collections.forCollection<FeeScheduleAuditDocument>("finance_fee_schedule_audit");
  }

  private async recordAudit(
    scheduleId: string, action: FeeScheduleAuditAction, version: number,
    fromStatus: FeeScheduleDocument["status"] | null, toStatus: FeeScheduleDocument["status"],
    session: import("mongodb").ClientSession, reason?: string
  ): Promise<void> {
    const context = this.tenant.require();
    await this.audits.insertOne({
      _id: randomUUID(), tenantId: context.tenantId, scheduleId, action, version,
      actor: context.subjectId, occurredAt: new Date(), fromStatus, toStatus,
      ...(reason ? { reason } : {})
    }, session);
  }

  private async advanceScopeGuard(scopeKey: string, currency: string, session: import("mongodb").ClientSession): Promise<void> {
    const context = this.tenant.require();
    const guardId = context.tenantId + ":" + currency + ":" + scopeKey;
    const existing = await this.scopeGuards.findOne({ _id: guardId }, session);
    if (!existing) {
      try {
        await this.scopeGuards.insertOne({
          _id: guardId, tenantId: context.tenantId, scopeKey, currency, revision: 0, updatedAt: new Date()
        }, session);
      } catch (error) {
        if (error && typeof error === "object" && "code" in error && error.code === 11000) {
          throw new ConflictException("Fee schedule scope changed concurrently; retry publication.");
        }
        throw error;
      }
    }
    const result = await this.scopeGuards.updateOne(
      { _id: guardId }, { $inc: { revision: 1 }, $set: { updatedAt: new Date() } }, session
    );
    if (result.modifiedCount !== 1) throw new ConflictException("Fee schedule scope changed concurrently; retry publication.");
  }

  private authorize(permission: string, schedule?: FeeScheduleDocument): void {
    const context = this.tenant.require();
    this.authorization.assertCurrentAllowed(
      { type: "finance-fee-schedule", ...(schedule ? { id: schedule._id, attributes: { status: schedule.status, currency: schedule.currency } } : {}), tenantId: context.tenantId },
      permission,
      { requiredPermissions: [permission] }
    );
  }

  private assertRecentMfa(): void {
    if (this.tenant.require().principal?.mfaVerified !== true) {
      throw new ForbiddenException("Recent multi-factor authentication is required for fee schedule publication and retirement.");
    }
  }

  private scopeKey(scope: FeeScheduleScope): string {
    return (scope.programId ?? "*") + "|" + (scope.academicTermId ?? "*");
  }

  private scopesOverlap(left: FeeScheduleScope, right: FeeScheduleScope): boolean {
    const programOverlap = !left.programId || !right.programId || left.programId === right.programId;
    const termOverlap = !left.academicTermId || !right.academicTermId || left.academicTermId === right.academicTermId;
    return programOverlap && termOverlap;
  }

  private async validateReferences(input: FeeScheduleInput, session: import("mongodb").ClientSession): Promise<void> {
    const scope = input.scope ?? {};
    if (scope.programId) {
      const program = await this.resources.findOne({
        resourceType: "academic_program", resourceId: scope.programId, status: "active"
      }, session);
      if (!program) throw new NotFoundException("An active academic programme in this tenant is required.");
    }
    if (scope.academicTermId) {
      const separator = scope.academicTermId.indexOf(":");
      const calendarId = scope.academicTermId.slice(0, separator);
      const termCode = scope.academicTermId.slice(separator + 1);
      const calendar = await this.calendars.findOne({ _id: calendarId, status: "published" }, session);
      if (!calendar) throw new NotFoundException("A published academic calendar is required for this fee schedule.");
      const term = calendar.terms.find(item => item.code === termCode);
      if (!term || term.status === "cancelled" || term.status === "completed") {
        throw new ConflictException("The selected academic term is unavailable for a fee schedule.");
      }
      const from = new Date(input.effectiveFrom + "T00:00:00.000Z");
      const to = new Date(input.effectiveTo + "T00:00:00.000Z");
      if (from.getTime() < term.startDate.getTime() || to.getTime() > term.endDate.getTime()) {
        throw new ConflictException("Term-scoped fee schedule dates must remain within the selected academic term.");
      }
    }
  }

  private versionDocument(
    scheduleId: string, version: number, input: FeeScheduleInput, actor: string, now: Date, changeNote: string
  ): FeeScheduleVersionDocument {
    const scope = input.scope ?? {};
    return {
      _id: randomUUID(), tenantId: this.tenant.require().tenantId,
      scheduleId, version, name: input.name, description: input.description,
      currency: input.currency, scope, scopeKey: this.scopeKey(scope),
      effectiveFrom: new Date(input.effectiveFrom + "T00:00:00.000Z"),
      effectiveTo: new Date(input.effectiveTo + "T00:00:00.000Z"),
      lines: input.lines.map(line => ({ ...line })),
      changeNote, createdBy: actor, createdAt: now
    };
  }

  async create(input: FeeScheduleInput): Promise<FeeScheduleDocument> {
    validateCreateFeeSchedule(input);
    this.authorize("finance.fee-schedule.manage");
    const context = this.tenant.require();
    return this.mongo.withTransaction(async session => {
      await this.validateReferences(input, session);
      const now = new Date();
      const scope = input.scope ?? {};
      const schedule: FeeScheduleDocument = {
        _id: randomUUID(), tenantId: context.tenantId,
        name: input.name, description: input.description, currency: input.currency,
        scope, scopeKey: this.scopeKey(scope),
        effectiveFrom: new Date(input.effectiveFrom + "T00:00:00.000Z"),
        effectiveTo: new Date(input.effectiveTo + "T00:00:00.000Z"),
        currentVersion: 1, status: "draft",
        createdBy: context.subjectId, updatedBy: context.subjectId,
        createdAt: now, updatedAt: now, publishedAt: null, retiredAt: null, retiredBy: null
      };
      await this.schedules.insertOne(schedule, session);
      await this.versions.insertOne(this.versionDocument(schedule._id, 1, input, context.subjectId, now, "Initial draft"), session);
      await this.outbox.append({
        eventType: "finance.fee-schedule.created", schemaVersion: 1,
        aggregateType: "finance-fee-schedule", aggregateId: schedule._id,
        payload: { version: 1, currency: schedule.currency, scopeKey: schedule.scopeKey, lineCount: input.lines.length }
      }, session);
      await this.recordAudit(schedule._id, "created", 1, null, "draft", session);
      return schedule;
    });
  }

  async update(scheduleId: string, input: UpdateFeeScheduleInput): Promise<FeeScheduleDocument> {
    if (typeof scheduleId !== "string" || !IDENTIFIER.test(scheduleId)) {
      throw new BadRequestException("A valid fee schedule identifier is required.");
    }
    validateUpdateFeeSchedule(input);
    const context = this.tenant.require();
    return this.mongo.withTransaction(async session => {
      const current = await this.schedules.findOne({ _id: scheduleId }, session);
      if (!current) throw new NotFoundException("Fee schedule was not found.");
      this.authorize("finance.fee-schedule.manage", current);
      if (current.status !== "draft") throw new ConflictException("Only draft fee schedules can be edited.");
      if (current.currentVersion !== input.expectedVersion) throw new ConflictException("Fee schedule version changed; reload and retry.");
      await this.validateReferences(input, session);
      const now = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const nextVersion = current.currentVersion + 1;
      const scope = input.scope ?? {};
      const result = await this.schedules.updateOne(
        { _id: scheduleId, status: "draft", currentVersion: input.expectedVersion },
        { $set: {
          name: input.name, description: input.description, currency: input.currency,
          scope, scopeKey: this.scopeKey(scope),
          effectiveFrom: new Date(input.effectiveFrom + "T00:00:00.000Z"),
          effectiveTo: new Date(input.effectiveTo + "T00:00:00.000Z"),
          currentVersion: nextVersion, updatedAt: now, updatedBy: context.subjectId
        } }, session
      );
      if (result.modifiedCount !== 1) throw new ConflictException("Fee schedule changed concurrently; reload and retry.");
      await this.versions.insertOne(this.versionDocument(scheduleId, nextVersion, input, context.subjectId, now, input.changeNote), session);
      await this.outbox.append({
        eventType: "finance.fee-schedule.version.created", schemaVersion: 1,
        aggregateType: "finance-fee-schedule", aggregateId: scheduleId,
        payload: { version: nextVersion, currency: input.currency, scopeKey: this.scopeKey(scope), lineCount: input.lines.length }
      }, session);
      await this.recordAudit(scheduleId, "version-created", nextVersion, "draft", "draft", session, input.changeNote);
      return {
        ...current, name: input.name, description: input.description, currency: input.currency,
        scope, scopeKey: this.scopeKey(scope),
        effectiveFrom: new Date(input.effectiveFrom + "T00:00:00.000Z"),
        effectiveTo: new Date(input.effectiveTo + "T00:00:00.000Z"),
        currentVersion: nextVersion, updatedAt: now, updatedBy: context.subjectId
      };
    });
  }

  async publish(scheduleId: string, input: { expectedVersion: number }): Promise<FeeScheduleDocument> {
    if (typeof scheduleId !== "string" || !IDENTIFIER.test(scheduleId)) throw new BadRequestException("A valid fee schedule identifier is required.");
    validateFeeScheduleLifecycle(input);
    const context = this.tenant.require();
    return this.mongo.withTransaction(async session => {
      const current = await this.schedules.findOne({ _id: scheduleId }, session);
      if (!current) throw new NotFoundException("Fee schedule was not found.");
      this.authorize("finance.fee-schedule.publish", current);
      this.assertRecentMfa();
      if (current.status !== "draft") throw new ConflictException("Only draft fee schedules can be published.");
      if (current.currentVersion !== input.expectedVersion) throw new ConflictException("Fee schedule version changed; reload and retry.");
      const snapshot = await this.versions.findOne({ scheduleId, version: current.currentVersion }, session);
      if (!snapshot) throw new ConflictException("The current immutable fee schedule version is missing.");
      await this.advanceScopeGuard("*", current.currency, session);
      const existing = await this.schedules.find({
        currency: current.currency, status: "published"
      }, session).limit(1001).toArray();
      if (existing.length > 1000) throw new ConflictException("Too many published fee schedules exist in this currency; resolve the scope before publication.");
      const overlaps = existing.some(other =>
        this.scopesOverlap(current.scope, other.scope) &&
        current.effectiveFrom.getTime() <= other.effectiveTo.getTime() &&
        other.effectiveFrom.getTime() <= current.effectiveTo.getTime()
      );
      if (overlaps) throw new ConflictException("A published fee schedule already overlaps this scope, currency and effective period.");
      if (current.scope.academicTermId) {
        const separator = current.scope.academicTermId.indexOf(":");
        await this.termDependencies.register({
          calendarId: current.scope.academicTermId.slice(0, separator),
          termCode: current.scope.academicTermId.slice(separator + 1),
          dependencyType: "finance",
          dependencyId: current._id
        }, session);
      }
      const now = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const result = await this.schedules.updateOne(
        { _id: scheduleId, status: "draft", currentVersion: input.expectedVersion },
        { $set: { status: "published", publishedAt: now, updatedAt: now, updatedBy: context.subjectId } }, session
      );
      if (result.modifiedCount !== 1) throw new ConflictException("Fee schedule changed concurrently; reload and retry.");
      await this.outbox.append({
        eventType: "finance.fee-schedule.published", schemaVersion: 1,
        aggregateType: "finance-fee-schedule", aggregateId: scheduleId,
        payload: { version: current.currentVersion, currency: current.currency, scopeKey: current.scopeKey }
      }, session);
      await this.recordAudit(scheduleId, "published", current.currentVersion, "draft", "published", session);
      return { ...current, status: "published", publishedAt: now, updatedAt: now, updatedBy: context.subjectId };
    });
  }

  async retire(scheduleId: string, input: { expectedVersion: number; reason: string }): Promise<FeeScheduleDocument> {
    if (typeof scheduleId !== "string" || !IDENTIFIER.test(scheduleId)) throw new BadRequestException("A valid fee schedule identifier is required.");
    validateFeeScheduleLifecycle(input, true);
    const context = this.tenant.require();
    return this.mongo.withTransaction(async session => {
      const current = await this.schedules.findOne({ _id: scheduleId }, session);
      if (!current) throw new NotFoundException("Fee schedule was not found.");
      this.authorize("finance.fee-schedule.retire", current);
      this.assertRecentMfa();
      if (current.status !== "published") throw new ConflictException("Only published fee schedules can be retired.");
      if (current.currentVersion !== input.expectedVersion) throw new ConflictException("Fee schedule version changed; reload and retry.");
      if (current.scope.academicTermId) {
        const separator = current.scope.academicTermId.indexOf(":");
        await this.termDependencies.releaseIfRegistered({
          calendarId: current.scope.academicTermId.slice(0, separator),
          termCode: current.scope.academicTermId.slice(separator + 1),
          dependencyType: "finance",
          dependencyId: current._id
        }, session);
      }
      const now = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const result = await this.schedules.updateOne(
        { _id: scheduleId, status: "published", currentVersion: input.expectedVersion },
        { $set: { status: "retired", retiredAt: now, retiredBy: context.subjectId, updatedAt: now, updatedBy: context.subjectId } }, session
      );
      if (result.modifiedCount !== 1) throw new ConflictException("Fee schedule changed concurrently; reload and retry.");
      await this.outbox.append({
        eventType: "finance.fee-schedule.retired", schemaVersion: 1,
        aggregateType: "finance-fee-schedule", aggregateId: scheduleId,
        payload: { version: current.currentVersion, reason: input.reason }
      }, session);
      await this.recordAudit(scheduleId, "retired", current.currentVersion, "published", "retired", session, input.reason);
      return { ...current, status: "retired", retiredAt: now, retiredBy: context.subjectId, updatedAt: now, updatedBy: context.subjectId };
    });
  }

  async listVersions(scheduleId: string) {
    if (typeof scheduleId !== "string" || !IDENTIFIER.test(scheduleId)) {
      throw new BadRequestException("A valid fee schedule identifier is required.");
    }
    const current = await this.schedules.findOne({ _id: scheduleId });
    if (!current) throw new NotFoundException("Fee schedule was not found.");
    this.authorize("finance.fee-schedule.read", current);
    const rows = await this.versions.find({ scheduleId }).sort({ version: -1 }).limit(100).toArray();
    return {
      items: rows.map(row => ({
        version: row.version, name: row.name, description: row.description, currency: row.currency,
        scope: row.scope, effectiveFrom: row.effectiveFrom.toISOString(), effectiveTo: row.effectiveTo.toISOString(),
        lines: row.lines, changeNote: row.changeNote, createdAt: row.createdAt.toISOString()
      })),
      limit: 100
    };
  }

  async listAudit(scheduleId: string) {
    if (typeof scheduleId !== "string" || !IDENTIFIER.test(scheduleId)) {
      throw new BadRequestException("A valid fee schedule identifier is required.");
    }
    const current = await this.schedules.findOne({ _id: scheduleId });
    if (!current) throw new NotFoundException("Fee schedule was not found.");
    this.authorize("finance.fee-schedule.read", current);
    const rows = await this.audits.find({ scheduleId }).sort({ occurredAt: -1, _id: 1 }).limit(100).toArray();
    return {
      items: rows.map(row => ({
        action: row.action, version: row.version, actor: row.actor,
        occurredAt: row.occurredAt.toISOString(), fromStatus: row.fromStatus,
        toStatus: row.toStatus, reason: row.reason ?? null
      })),
      limit: 100
    };
  }

  async list(input: { status?: string; limit?: string } = {}) {
    const context = this.tenant.require();
    this.authorization.assertCurrentAllowed(
      { type: "finance-fee-schedule-list", tenantId: context.tenantId },
      "finance.fee-schedule.read", { requiredPermissions: ["finance.fee-schedule.read"] }
    );
    const limit = input.limit === undefined ? 50 : Number(input.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new BadRequestException("Fee schedule limit must be from 1 to 100.");
    const status = input.status ?? "all";
    if (!["all", "draft", "published", "retired"].includes(status)) throw new BadRequestException("Fee schedule status filter is invalid.");
    const filter: Filter<FeeScheduleDocument> = status === "all" ? {} : { status: status as FeeScheduleDocument["status"] };
    const rows = await this.schedules.find(filter).sort({ updatedAt: -1, _id: 1 }).limit(limit).toArray();
    return {
      items: rows.map(row => ({
        _id: row._id, name: row.name, description: row.description, currency: row.currency,
        scope: row.scope, effectiveFrom: row.effectiveFrom.toISOString(), effectiveTo: row.effectiveTo.toISOString(),
        currentVersion: row.currentVersion, status: row.status,
        publishedAt: row.publishedAt?.toISOString() ?? null, updatedAt: row.updatedAt.toISOString()
      })),
      limit
    };
  }
}
