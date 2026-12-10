import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { MongoService } from "../database/mongo.service";
import { AuthorizationService } from "../authorization/authorization.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollection } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import {
  AcademicCalendarDocument,
  AcademicCalendarRevisionAction,
  AcademicCalendarRevisionDocument,
  CreateAcademicCalendarInput,
  AcademicCalendarTermLifecycleInput,
  ArchiveAcademicCalendarInput,
  ReopenAcademicCalendarInput,
  UpdateAcademicCalendarMetadataInput,
  UpdateAcademicCalendarTermsInput
} from "./calendar.types";
import { validateAcademicCalendarInput, validateAcademicCalendarLifecycleInput, validateUpdateAcademicCalendarMetadataInput, validateUpdateAcademicCalendarTermsInput } from "./calendar.validation";

@Injectable()
export class AcademicCalendarService {
  constructor(
    private readonly mongo: MongoService,
    private readonly tenantContext: TenantContextService,
    private readonly authorization: AuthorizationService,
    private readonly outbox: OutboxWriter,
    private readonly collections: TenantMongoCollectionFactory
  ) {}

  private get calendars(): TenantMongoCollection<AcademicCalendarDocument> {
    // MongoService connects during module initialization; resolve the collection lazily.
    return this.collections.forCollection<AcademicCalendarDocument>("academic_calendars");
  }

  private get revisions(): TenantMongoCollection<AcademicCalendarRevisionDocument> {
    return this.collections.forCollection<AcademicCalendarRevisionDocument>("academic_calendar_revisions");
  }

  private appendRevision(
    calendar: AcademicCalendarDocument,
    action: AcademicCalendarRevisionAction,
    actorId: string,
    session: import("mongodb").ClientSession
  ): Promise<unknown> {
    const snapshot: AcademicCalendarDocument = {
      ...calendar,
      terms: calendar.terms.map((term) => ({ ...term }))
    };
    return this.revisions.insertOne({
      _id: randomUUID(),
      tenantId: calendar.tenantId,
      calendarId: calendar._id,
      calendarUpdatedAt: calendar.updatedAt,
      action,
      recordedAt: new Date(),
      recordedBy: actorId,
      snapshot
    }, session);
  }

  async create(input: CreateAcademicCalendarInput): Promise<AcademicCalendarDocument> {
    const normalized = validateAcademicCalendarInput(input);
    const context = this.tenantContext.require();
    this.authorization.assertCurrentAllowed(
      { type: "academic-calendar", tenantId: context.tenantId },
      "academic.calendar.create",
      { requiredPermissions: ["academic.calendar.create"] }
    );

    const now = new Date();
    const calendar: AcademicCalendarDocument = {
      _id: randomUUID(),
      tenantId: context.tenantId,
      ...normalized,
      status: "draft",
      createdBy: context.subjectId,
      updatedBy: context.subjectId,
      createdAt: now,
      updatedAt: now
    };

    try {
      return await this.mongo.withTransaction(async (session) => {
        await this.calendars.insertOne(calendar, session);
        await this.appendRevision(calendar, "created", context.subjectId, session);
        await this.outbox.append({
          eventType: "academic.calendar.created",
          schemaVersion: 1,
          aggregateType: "academic-calendar",
          aggregateId: calendar._id,
          payload: {
            calendarId: calendar._id,
            academicYearCode: calendar.academicYearCode
          }
        }, session);
        return calendar;
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException("An academic calendar with this academicYearCode already exists for this tenant.");
      }
      throw error;
    }
  }

  async getById(calendarId: string): Promise<AcademicCalendarDocument> {
    const context = this.tenantContext.require();
    this.authorization.assertCurrentAllowed(
      { type: "academic-calendar", id: calendarId, tenantId: context.tenantId },
      "academic.calendar.read",
      { requiredPermissions: ["academic.calendar.read"] }
    );
    const calendar = await this.calendars.findOne({ _id: calendarId });
    if (!calendar) throw new NotFoundException("Academic calendar was not found.");
    return calendar;
  }

  async listRevisions(
    calendarId: string,
    limit = 25,
    before?: string
  ): Promise<AcademicCalendarRevisionDocument[]> {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new BadRequestException("Calendar revision list limit must be between 1 and 100.");
    }
    if (before !== undefined) {
      const parsed = new Date(before);
      if (!Number.isFinite(parsed.getTime()) || parsed.toISOString() !== before) {
        throw new BadRequestException("Calendar revision cursor must be a canonical ISO timestamp.");
      }
    }
    const context = this.tenantContext.require();
    const calendar = await this.calendars.findOne({ _id: calendarId });
    if (!calendar) throw new NotFoundException("Academic calendar was not found.");
    this.authorization.assertCurrentAllowed(
      { type: "academic-calendar", id: calendarId, tenantId: context.tenantId },
      "academic.calendar.history",
      { requiredPermissions: ["academic.calendar.read"] }
    );
    return this.revisions.find({
      calendarId,
      ...(before ? { calendarUpdatedAt: { $lt: new Date(before) } } : {})
    }).sort({ calendarUpdatedAt: -1 }).limit(limit).toArray();
  }

  async list(limit = 25): Promise<AcademicCalendarDocument[]> {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new BadRequestException("Calendar list limit must be between 1 and 100.");
    }
    const context = this.tenantContext.require();
    this.authorization.assertCurrentAllowed(
      { type: "academic-calendar", tenantId: context.tenantId },
      "academic.calendar.list",
      { requiredPermissions: ["academic.calendar.read"] }
    );
    return this.calendars.find({}).sort({ startDate: -1 }).limit(limit).toArray();
  }


  async updateMetadata(
    calendarId: string,
    input: UpdateAcademicCalendarMetadataInput
  ): Promise<AcademicCalendarDocument> {
    validateUpdateAcademicCalendarMetadataInput(input);
    const context = this.tenantContext.require();
    try {
      return await this.mongo.withTransaction(async (session) => {
        const current = await this.calendars.findOne({ _id: calendarId }, session);
        if (!current) throw new NotFoundException("Academic calendar was not found.");

        this.authorization.assertCurrentAllowed(
          {
            type: "academic-calendar",
            id: current._id,
            tenantId: current.tenantId,
            attributes: { status: current.status, termCount: current.terms.length }
          },
          "academic.calendar.update",
          {
            requiredPermissions: ["academic.calendar.update"],
            conditions: [{ path: "resource.attributes.status", operator: "equals", value: "draft" }]
          }
        );
        if (current.status !== "draft") {
          throw new ConflictException("Only draft academic calendars can have their metadata changed.");
        }
        if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) {
          throw new ConflictException("Academic calendar changed since metadata editing began; reload and retry.");
        }

        const normalized = validateAcademicCalendarInput({
          academicYearCode: input.academicYearCode,
          name: input.name,
          timezone: input.timezone,
          startDate: input.startDate,
          endDate: input.endDate,
          terms: current.terms.map((term) => ({
            code: term.code,
            name: term.name,
            startDate: term.startDate.toISOString(),
            endDate: term.endDate.toISOString()
          }))
        });
        const now = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
        const result = await this.calendars.updateOne(
          { _id: calendarId, status: "draft", updatedAt: current.updatedAt },
          { $set: {
            academicYearCode: normalized.academicYearCode,
            name: normalized.name,
            timezone: normalized.timezone,
            startDate: normalized.startDate,
            endDate: normalized.endDate,
            updatedAt: now,
            updatedBy: context.subjectId
          } },
          session
        );
        if (result.modifiedCount !== 1) {
          throw new ConflictException("Academic calendar changed before metadata was updated; reload and retry.");
        }
        const updated: AcademicCalendarDocument = {
          ...current,
          academicYearCode: normalized.academicYearCode,
          name: normalized.name,
          timezone: normalized.timezone,
          startDate: normalized.startDate,
          endDate: normalized.endDate,
          updatedAt: now,
          updatedBy: context.subjectId
        };
        await this.appendRevision(updated, "metadata-updated", context.subjectId, session);
        await this.outbox.append({
          eventType: "academic.calendar.updated",
          schemaVersion: 1,
          aggregateType: "academic-calendar",
          aggregateId: calendarId,
          payload: { calendarId, changedFields: ["academicYearCode", "name", "timezone", "startDate", "endDate"] }
        }, session);
        return updated;
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException("An academic calendar with this academicYearCode already exists for this tenant.");
      }
      throw error;
    }
  }

  async updateTerms(
    calendarId: string,
    input: UpdateAcademicCalendarTermsInput
  ): Promise<AcademicCalendarDocument> {
    validateUpdateAcademicCalendarTermsInput(input);
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async (session) => {
      const current = await this.calendars.findOne({ _id: calendarId }, session);
      if (!current) throw new NotFoundException("Academic calendar was not found.");

      this.authorization.assertCurrentAllowed(
        {
          type: "academic-calendar",
          id: current._id,
          tenantId: current.tenantId,
          attributes: { status: current.status, termCount: current.terms.length }
        },
        "academic.calendar.update",
        {
          requiredPermissions: ["academic.calendar.update"],
          conditions: [{ path: "resource.attributes.status", operator: "equals", value: "draft" }]
        }
      );
      if (current.status !== "draft") {
        throw new ConflictException("Only draft academic calendars can have their terms changed.");
      }
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) {
        throw new ConflictException("Academic calendar changed since term editing began; reload and retry.");
      }

      const normalized = validateAcademicCalendarInput({
        academicYearCode: current.academicYearCode,
        name: current.name,
        timezone: current.timezone,
        startDate: current.startDate.toISOString(),
        endDate: current.endDate.toISOString(),
        terms: input.terms
      });
      const now = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const result = await this.calendars.updateOne(
        { _id: calendarId, status: "draft", updatedAt: current.updatedAt },
        { $set: { terms: normalized.terms, updatedAt: now, updatedBy: context.subjectId } },
        session
      );
      if (result.modifiedCount !== 1) {
        throw new ConflictException("Academic calendar changed before its terms were updated; reload and retry.");
      }

      const updated: AcademicCalendarDocument = {
        ...current,
        terms: normalized.terms,
        updatedAt: now,
        updatedBy: context.subjectId
      };
      await this.appendRevision(updated, "terms-updated", context.subjectId, session);
      await this.outbox.append({
        eventType: "academic.calendar.terms.updated",
        schemaVersion: 1,
        aggregateType: "academic-calendar",
        aggregateId: calendarId,
        payload: { calendarId, termCount: normalized.terms.length }
      }, session);
      return updated;
    });
  }



  async activateTerm(
    calendarId: string,
    termCode: string,
    input: AcademicCalendarTermLifecycleInput
  ): Promise<AcademicCalendarDocument> {
    validateAcademicCalendarLifecycleInput(input);
    if (!/^[A-Z0-9_-]{1,24}$/.test(termCode)) {
      throw new BadRequestException("termCode must contain 1–24 uppercase letters, numbers, underscores or hyphens.");
    }
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async (session) => {
      const current = await this.calendars.findOne({ _id: calendarId }, session);
      if (!current) throw new NotFoundException("Academic calendar was not found.");
      this.authorization.assertCurrentAllowed(
        {
          type: "academic-calendar",
          id: current._id,
          tenantId: current.tenantId,
          attributes: { status: current.status, activeTermCount: current.terms.filter((term) => term.status === "active").length }
        },
        "academic.calendar.term.activate",
        {
          requiredPermissions: ["academic.calendar.term.activate"],
          conditions: [{ path: "resource.attributes.status", operator: "equals", value: "published" }]
        }
      );
      if (current.status !== "published") {
        throw new ConflictException("Only terms in a published academic calendar can be activated.");
      }
      const target = current.terms.find((term) => term.code === termCode);
      if (!target) throw new NotFoundException("Academic calendar term was not found.");
      if (target.status !== "scheduled") {
        throw new ConflictException("Only scheduled academic terms can be activated.");
      }
      if (current.terms.some((term) => term.status === "active")) {
        throw new ConflictException("Another academic term is already active in this calendar.");
      }
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) {
        throw new ConflictException("Academic calendar changed before term activation; reload and retry.");
      }

      const now = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const terms = current.terms.map((term) => term.code === termCode ? { ...term, status: "active" as const } : term);
      const result = await this.calendars.updateOne(
        { _id: calendarId, status: "published", updatedAt: current.updatedAt },
        { $set: { terms, updatedAt: now, updatedBy: context.subjectId } },
        session
      );
      if (result.modifiedCount !== 1) {
        throw new ConflictException("Academic calendar changed before term activation; reload and retry.");
      }
      const updated: AcademicCalendarDocument = { ...current, terms, updatedAt: now, updatedBy: context.subjectId };
      await this.appendRevision(updated, "term-activated", context.subjectId, session);
      await this.outbox.append({
        eventType: "academic.calendar.term.activated",
        schemaVersion: 1,
        aggregateType: "academic-calendar",
        aggregateId: calendarId,
        payload: { calendarId, termCode }
      }, session);
      return updated;
    });
  }

  async completeTerm(
    calendarId: string,
    termCode: string,
    input: AcademicCalendarTermLifecycleInput
  ): Promise<AcademicCalendarDocument> {
    validateAcademicCalendarLifecycleInput(input);
    if (!/^[A-Z0-9_-]{1,24}$/.test(termCode)) {
      throw new BadRequestException("termCode must contain 1–24 uppercase letters, numbers, underscores or hyphens.");
    }
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async (session) => {
      const current = await this.calendars.findOne({ _id: calendarId }, session);
      if (!current) throw new NotFoundException("Academic calendar was not found.");
      this.authorization.assertCurrentAllowed(
        {
          type: "academic-calendar",
          id: current._id,
          tenantId: current.tenantId,
          attributes: { status: current.status }
        },
        "academic.calendar.term.complete",
        {
          requiredPermissions: ["academic.calendar.term.complete"],
          conditions: [{ path: "resource.attributes.status", operator: "equals", value: "published" }]
        }
      );
      if (current.status !== "published") {
        throw new ConflictException("Only terms in a published academic calendar can be completed.");
      }
      const target = current.terms.find((term) => term.code === termCode);
      if (!target) throw new NotFoundException("Academic calendar term was not found.");
      if (target.status !== "active") {
        throw new ConflictException("Only active academic terms can be completed.");
      }
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) {
        throw new ConflictException("Academic calendar changed before term completion; reload and retry.");
      }

      const now = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const terms = current.terms.map((term) => term.code === termCode ? { ...term, status: "completed" as const } : term);
      const result = await this.calendars.updateOne(
        { _id: calendarId, status: "published", updatedAt: current.updatedAt },
        { $set: { terms, updatedAt: now, updatedBy: context.subjectId } },
        session
      );
      if (result.modifiedCount !== 1) {
        throw new ConflictException("Academic calendar changed before term completion; reload and retry.");
      }
      const updated: AcademicCalendarDocument = { ...current, terms, updatedAt: now, updatedBy: context.subjectId };
      await this.appendRevision(updated, "term-completed", context.subjectId, session);
      await this.outbox.append({
        eventType: "academic.calendar.term.completed",
        schemaVersion: 1,
        aggregateType: "academic-calendar",
        aggregateId: calendarId,
        payload: { calendarId, termCode }
      }, session);
      return updated;
    });
  }

  async archive(
    calendarId: string,
    input: ArchiveAcademicCalendarInput
  ): Promise<AcademicCalendarDocument> {
    validateAcademicCalendarLifecycleInput(input);
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async (session) => {
      const current = await this.calendars.findOne({ _id: calendarId }, session);
      if (!current) throw new NotFoundException("Academic calendar was not found.");

      this.authorization.assertCurrentAllowed(
        {
          type: "academic-calendar",
          id: current._id,
          tenantId: current.tenantId,
          attributes: { status: current.status, activeTermCount: current.terms.filter((term) => term.status === "active").length }
        },
        "academic.calendar.archive",
        {
          requiredPermissions: ["academic.calendar.archive"],
          conditions: [{ path: "resource.attributes.status", operator: "equals", value: "published" }]
        }
      );
      if (current.status !== "published") {
        throw new ConflictException("Only published academic calendars can be archived.");
      }
      if (current.terms.some((term) => term.status === "active")) {
        throw new ConflictException("A calendar with an active academic term cannot be archived.");
      }
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) {
        throw new ConflictException("Academic calendar changed before archival; reload and retry.");
      }

      const now = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const result = await this.calendars.updateOne(
        { _id: calendarId, status: "published", updatedAt: current.updatedAt },
        { $set: { status: "archived", updatedAt: now, updatedBy: context.subjectId } },
        session
      );
      if (result.modifiedCount !== 1) {
        throw new ConflictException("Academic calendar changed before archival; reload and retry.");
      }
      const archived: AcademicCalendarDocument = { ...current, status: "archived", updatedAt: now, updatedBy: context.subjectId };
      await this.appendRevision(archived, "archived", context.subjectId, session);
      await this.outbox.append({
        eventType: "academic.calendar.archived",
        schemaVersion: 1,
        aggregateType: "academic-calendar",
        aggregateId: calendarId,
        payload: { calendarId }
      }, session);
      return archived;
    });
  }

  async reopen(
    calendarId: string,
    input: ReopenAcademicCalendarInput
  ): Promise<AcademicCalendarDocument> {
    validateAcademicCalendarLifecycleInput(input);
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async (session) => {
      const current = await this.calendars.findOne({ _id: calendarId }, session);
      if (!current) throw new NotFoundException("Academic calendar was not found.");

      this.authorization.assertCurrentAllowed(
        {
          type: "academic-calendar",
          id: current._id,
          tenantId: current.tenantId,
          attributes: { status: current.status, hasPublishedAt: Boolean(current.publishedAt) }
        },
        "academic.calendar.reopen",
        {
          requiredPermissions: ["academic.calendar.reopen"],
          conditions: [{ path: "resource.attributes.status", operator: "equals", value: "archived" }]
        }
      );
      if (current.status !== "archived" || !current.publishedAt) {
        throw new ConflictException("Only previously published archived calendars can be reopened.");
      }
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) {
        throw new ConflictException("Academic calendar changed before reopening; reload and retry.");
      }

      const now = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const result = await this.calendars.updateOne(
        { _id: calendarId, status: "archived", updatedAt: current.updatedAt },
        { $set: { status: "published", updatedAt: now, updatedBy: context.subjectId } },
        session
      );
      if (result.modifiedCount !== 1) {
        throw new ConflictException("Academic calendar changed before reopening; reload and retry.");
      }
      const reopened: AcademicCalendarDocument = { ...current, status: "published", updatedAt: now, updatedBy: context.subjectId };
      await this.appendRevision(reopened, "reopened", context.subjectId, session);
      await this.outbox.append({
        eventType: "academic.calendar.reopened",
        schemaVersion: 1,
        aggregateType: "academic-calendar",
        aggregateId: calendarId,
        payload: { calendarId }
      }, session);
      return reopened;
    });
  }

  async publish(calendarId: string): Promise<AcademicCalendarDocument> {
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async (session) => {
      const current = await this.calendars.findOne({ _id: calendarId }, session);
      if (!current) throw new NotFoundException("Academic calendar was not found.");
      this.authorization.assertCurrentAllowed(
        {
          type: "academic-calendar",
          id: current._id,
          tenantId: current.tenantId,
          attributes: { status: current.status, termCount: current.terms.length }
        },
        "academic.calendar.publish",
        {
          requiredPermissions: ["academic.calendar.publish"],
          conditions: [{ path: "resource.attributes.status", operator: "equals", value: "draft" }]
        }
      );
      if (current.status !== "draft" || current.terms.length === 0) {
        throw new ConflictException("Only a draft academic calendar with at least one term can be published.");
      }

      const now = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const result = await this.calendars.updateOne(
        { _id: calendarId, status: "draft", updatedAt: current.updatedAt },
        { $set: { status: "published", publishedAt: now, updatedAt: now, updatedBy: context.subjectId } },
        session
      );
      if (result.modifiedCount !== 1) {
        throw new ConflictException("Academic calendar changed before publication; reload and retry.");
      }
      const published: AcademicCalendarDocument = {
        ...current,
        status: "published",
        publishedAt: now,
        updatedAt: now,
        updatedBy: context.subjectId
      };
      await this.appendRevision(published, "published", context.subjectId, session);
      await this.outbox.append({
        eventType: "academic.calendar.published",
        schemaVersion: 1,
        aggregateType: "academic-calendar",
        aggregateId: calendarId,
        payload: { calendarId }
      }, session);
      return published;
    });
  }
}
