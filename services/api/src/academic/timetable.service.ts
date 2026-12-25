import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { AuthorizationService } from "../authorization/authorization.service";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollection } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { AcademicCalendarDocument } from "./calendar.types";
import { AcademicTermDependencyService } from "./academic-term-dependency.service";
import { CreateTimetableInput, PublishTimetableInput, TimetableDocument, UpdateTimetableInput } from "./timetable.types";
import { validateExpectedUpdatedAt, validateTimetableReference, validateTimetableSlots } from "./timetable.validation";

@Injectable()
export class TimetableService {
  constructor(
    private readonly mongo: MongoService,
    private readonly tenantContext: TenantContextService,
    private readonly authorization: AuthorizationService,
    private readonly outbox: OutboxWriter,
    private readonly collections: TenantMongoCollectionFactory,
    private readonly termDependencies: AcademicTermDependencyService
  ) {}

  private get timetables(): TenantMongoCollection<TimetableDocument> {
    return this.collections.forCollection<TimetableDocument>("academic_timetables");
  }

  private get calendars(): TenantMongoCollection<AcademicCalendarDocument> {
    return this.collections.forCollection<AcademicCalendarDocument>("academic_calendars");
  }

  private scheduleId(calendarId: string, termCode: string): string {
    return "timetable:" + this.tenantContext.require().tenantId + ":" + calendarId + ":" + termCode;
  }

  private async assertPublishedTerm(calendarId: string, termCode: string, session?: import("mongodb").ClientSession): Promise<AcademicCalendarDocument> {
    const calendar = await this.calendars.findOne({ _id: calendarId }, session);
    if (!calendar) throw new NotFoundException("Academic calendar was not found.");
    if (calendar.status !== "published") throw new ConflictException("A timetable requires a published academic calendar.");
    const term = calendar.terms.find((item) => item.code === termCode);
    if (!term) throw new NotFoundException("Academic calendar term was not found.");
    if (term.status !== "scheduled" && term.status !== "active") {
      throw new ConflictException("A timetable can only be changed for a scheduled or active academic term.");
    }
    return calendar;
  }

  async create(input: CreateTimetableInput): Promise<TimetableDocument> {
    validateTimetableReference(input?.calendarId, input?.termCode);
    const context = this.tenantContext.require();
    const resource = { type: "academic-timetable", id: this.scheduleId(input.calendarId, input.termCode), tenantId: context.tenantId };
    this.authorization.assertCurrentAllowed(resource, "academic.timetable.create", { requiredPermissions: ["academic.timetable.create"] });
    const slots = validateTimetableSlots(input.slots, input.calendarId, input.termCode);
    try {
      return await this.mongo.withTransaction(async (session) => {
        const calendar = await this.assertPublishedTerm(input.calendarId, input.termCode, session);
        const id = this.scheduleId(input.calendarId, input.termCode);
        const existing = await this.timetables.findOne({ _id: id }, session);
        if (existing) throw new ConflictException("A timetable already exists for this academic term.");
        const now = new Date();
        const document: TimetableDocument = {
          _id: id, tenantId: context.tenantId, calendarId: input.calendarId, termCode: input.termCode,
          timezone: calendar.timezone, status: "draft", slots,
          createdBy: context.subjectId, updatedBy: context.subjectId, createdAt: now, updatedAt: now
        };
        await this.timetables.insertOne(document, session);
        await this.termDependencies.register({
          calendarId: input.calendarId,
          termCode: input.termCode,
          dependencyType: "timetable",
          dependencyId: id
        }, session);
        await this.outbox.append({
          eventType: "academic.timetable.created", schemaVersion: 1,
          aggregateType: "academic-timetable", aggregateId: id,
          payload: { calendarId: input.calendarId, termCode: input.termCode, slotCount: slots.length }
        }, session);
        return document;
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) throw new ConflictException("A timetable already exists for this academic term.");
      throw error;
    }
  }

  async list(limit = 50): Promise<TimetableDocument[]> {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new BadRequestException("Timetable list limit must be between 1 and 100.");
    const context = this.tenantContext.require();
    this.authorization.assertCurrentAllowed({ type: "academic-timetable-collection", id: context.tenantId, tenantId: context.tenantId }, "academic.timetable.read", { requiredPermissions: ["academic.timetable.read"] });
    return this.timetables.find({}).sort({ updatedAt: -1, _id: 1 }).limit(limit).toArray();
  }

  async get(calendarId: string, termCode: string): Promise<TimetableDocument> {
    validateTimetableReference(calendarId, termCode);
    const context = this.tenantContext.require();
    const id = this.scheduleId(calendarId, termCode);
    this.authorization.assertCurrentAllowed({ type: "academic-timetable", id, tenantId: context.tenantId }, "academic.timetable.read", { requiredPermissions: ["academic.timetable.read"] });
    const timetable = await this.timetables.findOne({ _id: id });
    if (!timetable) throw new NotFoundException("Timetable was not found.");
    return timetable;
  }

  async update(calendarId: string, termCode: string, input: UpdateTimetableInput): Promise<TimetableDocument> {
    validateTimetableReference(calendarId, termCode);
    const expectedUpdatedAt = validateExpectedUpdatedAt(input?.expectedUpdatedAt);
    const slots = validateTimetableSlots(input?.slots, calendarId, termCode);
    const context = this.tenantContext.require();
    const id = this.scheduleId(calendarId, termCode);
    this.authorization.assertCurrentAllowed({ type: "academic-timetable", id, tenantId: context.tenantId }, "academic.timetable.update", { requiredPermissions: ["academic.timetable.update"] });
    return this.mongo.withTransaction(async (session) => {
      const current = await this.timetables.findOne({ _id: id }, session);
      if (!current) throw new NotFoundException("Timetable was not found.");
      if (current.status !== "draft") throw new ConflictException("Only draft timetables can be edited.");
      if (current.updatedAt.toISOString() !== expectedUpdatedAt.toISOString()) throw new ConflictException("Timetable changed before update; reload and retry.");
      await this.assertPublishedTerm(calendarId, termCode, session);
      const now = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const result = await this.timetables.updateOne(
        { _id: id, status: "draft", updatedAt: current.updatedAt },
        { $set: { slots, updatedAt: now, updatedBy: context.subjectId } }, session
      );
      if (result.modifiedCount !== 1) throw new ConflictException("Timetable changed before update; reload and retry.");
      await this.outbox.append({
        eventType: "academic.timetable.updated", schemaVersion: 1,
        aggregateType: "academic-timetable", aggregateId: id,
        payload: { calendarId, termCode, slotCount: slots.length }
      }, session);
      return { ...current, slots, updatedAt: now, updatedBy: context.subjectId };
    });
  }

  async publish(calendarId: string, termCode: string, input: PublishTimetableInput): Promise<TimetableDocument> {
    validateTimetableReference(calendarId, termCode);
    const expectedUpdatedAt = validateExpectedUpdatedAt(input?.expectedUpdatedAt);
    const context = this.tenantContext.require();
    const id = this.scheduleId(calendarId, termCode);
    this.authorization.assertCurrentAllowed({ type: "academic-timetable", id, tenantId: context.tenantId }, "academic.timetable.publish", { requiredPermissions: ["academic.timetable.publish"] });
    return this.mongo.withTransaction(async (session) => {
      const current = await this.timetables.findOne({ _id: id }, session);
      if (!current) throw new NotFoundException("Timetable was not found.");
      if (current.status !== "draft") throw new ConflictException("Only draft timetables can be published.");
      if (current.updatedAt.toISOString() !== expectedUpdatedAt.toISOString()) throw new ConflictException("Timetable changed before publication; reload and retry.");
      await this.assertPublishedTerm(calendarId, termCode, session);
      const slots = validateTimetableSlots(current.slots, calendarId, termCode);
      const now = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const result = await this.timetables.updateOne(
        { _id: id, status: "draft", updatedAt: current.updatedAt },
        { $set: { status: "published", publishedAt: now, updatedAt: now, updatedBy: context.subjectId } }, session
      );
      if (result.modifiedCount !== 1) throw new ConflictException("Timetable changed before publication; reload and retry.");
      await this.outbox.append({
        eventType: "academic.timetable.published", schemaVersion: 1,
        aggregateType: "academic-timetable", aggregateId: id,
        payload: { calendarId, termCode, slotCount: slots.length }
      }, session);
      return { ...current, status: "published", publishedAt: now, updatedAt: now, updatedBy: context.subjectId };
    });
  }
}
