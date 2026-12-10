import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { ClientSession } from "mongodb";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollection, TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { AcademicCalendarDocument } from "./calendar.types";

export type AcademicTermDependencyType =
  | "timetable" | "course-offering" | "enrolment" | "attendance" | "assessment" | "finance";

export interface AcademicTermDependencyDocument extends TenantOwnedDocument {
  _id: string;
  calendarId: string;
  termCode: string;
  dependencyType: AcademicTermDependencyType;
  dependencyId: string;
  status: "active" | "released";
  createdBy: string;
  createdAt: Date;
  releasedBy?: string;
  releasedAt?: Date;
}

/**
 * Internal cross-domain registry. Call register/release inside the same
 * MongoDB transaction as the dependent domain mutation. The calendar
 * cancellation workflow treats any active registry entry as a hard blocker.
 */
@Injectable()
export class AcademicTermDependencyService {
  constructor(
    private readonly tenantContext: TenantContextService,
    private readonly collections: TenantMongoCollectionFactory
  ) {}

  private get calendars(): TenantMongoCollection<AcademicCalendarDocument> {
    return this.collections.forCollection<AcademicCalendarDocument>("academic_calendars");
  }

  private get dependencies(): TenantMongoCollection<AcademicTermDependencyDocument> {
    return this.collections.forCollection<AcademicTermDependencyDocument>("academic_term_dependencies");
  }

  async register(
    input: { calendarId: string; termCode: string; dependencyType: AcademicTermDependencyType; dependencyId: string },
    session: ClientSession
  ): Promise<AcademicTermDependencyDocument> {
    const context = this.tenantContext.require();
    if (!input || typeof input !== "object" ||
        typeof input.calendarId !== "string" || input.calendarId.length < 1 || input.calendarId.length > 128 ||
        typeof input.termCode !== "string" || !/^[A-Z0-9_-]{1,24}$/.test(input.termCode) ||
        typeof input.dependencyId !== "string" || input.dependencyId.length < 1 || input.dependencyId.length > 128 ||
        !["timetable", "course-offering", "enrolment", "attendance", "assessment", "finance"].includes(input.dependencyType)) {
      throw new BadRequestException("Academic term dependency identity is invalid.");
    }
    const calendar = await this.calendars.findOne({ _id: input.calendarId }, session);
    if (!calendar) throw new NotFoundException("Academic calendar was not found.");
    if (calendar.status !== "published") {
      throw new ConflictException("Dependencies can be registered only against published academic calendars.");
    }
    const term = calendar.terms.find((candidate) => candidate.code === input.termCode);
    if (!term) throw new NotFoundException("Academic calendar term was not found.");
    if (term.status === "cancelled" || term.status === "completed") {
      throw new ConflictException("Dependencies cannot be registered against cancelled or completed terms.");
    }
    const now = new Date();
    const dependency: AcademicTermDependencyDocument = {
      _id: randomUUID(),
      tenantId: context.tenantId,
      calendarId: input.calendarId,
      termCode: input.termCode,
      dependencyType: input.dependencyType,
      dependencyId: input.dependencyId,
      status: "active",
      createdBy: context.subjectId,
      createdAt: now
    };
    try {
      await this.dependencies.insertOne(dependency, session);
      return dependency;
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException("This academic term dependency is already registered.");
      }
      throw error;
    }
  }

  async release(
    input: { calendarId: string; termCode: string; dependencyType: AcademicTermDependencyType; dependencyId: string },
    session: ClientSession
  ): Promise<void> {
    const context = this.tenantContext.require();
    const current = await this.dependencies.findOne({
      calendarId: input.calendarId,
      termCode: input.termCode,
      dependencyType: input.dependencyType,
      dependencyId: input.dependencyId
    }, session);
    if (!current) throw new NotFoundException("Academic term dependency was not found.");
    if (current.status === "released") return;
    const releasedAt = new Date();
    const result = await this.dependencies.updateOne(
      { _id: current._id, status: "active" },
      { $set: { status: "released", releasedBy: context.subjectId, releasedAt } },
      session
    );
    if (result.modifiedCount !== 1) {
      throw new ConflictException("Academic term dependency changed before release; retry the operation.");
    }
  }
}
