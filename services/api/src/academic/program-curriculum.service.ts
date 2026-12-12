import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { Filter } from "mongodb";
import type { ClientSession } from "mongodb";
import { AuthorizationService } from "../authorization/authorization.service";
import { AccessAttributeValue } from "../authorization/access.types";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollection, TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { AcademicCalendarDocument } from "./calendar.types";
import { AcademicCourseDocument } from "./course-offering.types";
import { AcademicOrganizationDocument } from "./organization.types";
import {
  AcademicCurriculumDocument,
  AcademicCurriculumStatus,
  AcademicProgramDocument,
  AcademicProgramStatus,
  ArchiveAcademicProgramInput,
  CreateAcademicCurriculumInput,
  CreateAcademicProgramInput,
  CurriculumLifecycleInput,
  CurriculumRequirement,
  RetireAcademicCurriculumInput,
  UpdateAcademicCurriculumInput,
  UpdateAcademicProgramInput
} from "./program-curriculum.types";
import {
  validateArchiveAcademicProgram,
  validateCreateAcademicCurriculum,
  validateCreateAcademicProgram,
  validateCurriculumLifecycle,
  validateProgramLifecycle,
  validateRetireAcademicCurriculum,
  validateUpdateAcademicCurriculum,
  validateUpdateAcademicProgram
} from "./program-curriculum.validation";

const PROGRAM_STATUSES: readonly AcademicProgramStatus[] = ["draft", "active", "archived"];
const CURRICULUM_STATUSES: readonly AcademicCurriculumStatus[] = ["draft", "published", "retired"];
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

@Injectable()
export class ProgramCurriculumService {
  constructor(
    private readonly mongo: MongoService,
    private readonly tenantContext: TenantContextService,
    private readonly authorization: AuthorizationService,
    private readonly outbox: OutboxWriter,
    private readonly collections: TenantMongoCollectionFactory
  ) {}

  private get programs(): TenantMongoCollection<AcademicProgramDocument> {
    return this.collections.forCollection<AcademicProgramDocument>("academic_programs");
  }

  private get curricula(): TenantMongoCollection<AcademicCurriculumDocument> {
    return this.collections.forCollection<AcademicCurriculumDocument>("academic_curriculum_versions");
  }

  private get courses(): TenantMongoCollection<AcademicCourseDocument> {
    return this.collections.forCollection<AcademicCourseDocument>("academic_courses");
  }

  private get calendars(): TenantMongoCollection<AcademicCalendarDocument> {
    return this.collections.forCollection<AcademicCalendarDocument>("academic_calendars");
  }

  private get organizations(): TenantMongoCollection<AcademicOrganizationDocument> {
    return this.collections.forCollection<AcademicOrganizationDocument>("academic_organizations");
  }

  private authorize(
    permission: string,
    resource?: { type: string; id?: string; attributes?: Readonly<Record<string, AccessAttributeValue>> }
  ): void {
    const context = this.tenantContext.require();
    this.authorization.assertCurrentAllowed(
      resource ? { ...resource, tenantId: context.tenantId } : { type: "academic-program", tenantId: context.tenantId },
      permission,
      { requiredPermissions: [permission] }
    );
  }

  private normalizeLimit(value: number): number {
    if (!Number.isInteger(value) || value < 1 || value > 100) {
      throw new BadRequestException("limit must be an integer between 1 and 100.");
    }
    return value;
  }

  private async conflictOnDuplicateKey<T>(operation: Promise<T>, message: string): Promise<T> {
    try {
      return await operation;
    } catch (error) {
      if ((error as { code?: number }).code === 11000) throw new ConflictException(message);
      throw error;
    }
  }

  private async activeDepartment(departmentId: string, session: ClientSession): Promise<void> {
    const department = await this.organizations.findOne({ _id: departmentId, status: "active" }, session);
    if (!department || department.type !== "department") {
      throw new NotFoundException("The selected active academic department was not found.");
    }
  }

  private async activeProgram(programId: string, session: ClientSession): Promise<AcademicProgramDocument> {
    const program = await this.programs.findOne({ _id: programId, status: "active" }, session);
    if (!program) throw new NotFoundException("The selected active academic program was not found.");
    await this.activeDepartment(program.departmentId, session);
    return program;
  }

  private async effectiveTerm(calendarId: string, termCode: string, session: ClientSession): Promise<{
    calendar: AcademicCalendarDocument;
    effectiveTermId: string;
  }> {
    if (!IDENTIFIER.test(calendarId) || !/^[A-Z0-9_-]{1,24}$/.test(termCode)) {
      throw new BadRequestException("A valid published academic calendar and term code are required.");
    }
    const calendar = await this.calendars.findOne({ _id: calendarId, status: "published" }, session);
    if (!calendar) throw new NotFoundException("A published academic calendar is required for a curriculum version.");
    const term = calendar.terms.find(candidate => candidate.code === termCode);
    if (!term) throw new NotFoundException("The selected academic term was not found in the published calendar.");
    if (term.status === "cancelled" || term.status === "completed") {
      throw new ConflictException("A curriculum version cannot become effective in a cancelled or completed academic term.");
    }
    const effectiveTermId = calendarId + ":" + termCode;
    if (effectiveTermId.length > 128) throw new BadRequestException("The effective academic-term reference exceeds the supported length.");
    return { calendar, effectiveTermId };
  }

  private async resolveRequirements(
    program: AcademicProgramDocument,
    input: CreateAcademicCurriculumInput,
    session: ClientSession
  ): Promise<{ requirements: CurriculumRequirement[]; totalCredits: number }> {
    const ids = input.requirements.map(item => item.courseId);
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException("A course may appear only once in a curriculum version.");
    }
    if (input.requirements.some(item => item.termSequence > program.durationTerms)) {
      throw new BadRequestException("A curriculum course term sequence cannot exceed the program duration.");
    }
    const activeCourses = await this.courses.find({
      _id: { $in: ids },
      status: "active"
    }, session).limit(101).toArray();
    const byId = new Map(activeCourses.map(course => [course._id, course]));
    if (byId.size !== ids.length) {
      throw new ConflictException("Every curriculum requirement must reference an active course in this tenant.");
    }
    const requirements = input.requirements.map(item => {
      const course = byId.get(item.courseId);
      if (!course) throw new ConflictException("A curriculum course requirement is no longer active.");
      return {
        courseId: course._id,
        courseCode: course.code,
        courseTitle: course.title,
        credits: course.credits,
        requirementType: item.requirementType,
        termSequence: item.termSequence
      };
    });
    const totalCredits = requirements.reduce((sum, item) => sum + item.credits, 0);
    if (!Number.isFinite(totalCredits) || totalCredits <= 0 || totalCredits > 6000) {
      throw new ConflictException("The curriculum credit total is outside the supported institutional range.");
    }
    return { requirements, totalCredits };
  }

  async listPrograms(status = "all", limit = 100): Promise<{ items: AcademicProgramDocument[]; limit: number }> {
    this.authorize("academic.program.read");
    const safeLimit = this.normalizeLimit(limit);
    if (status !== "all" && !PROGRAM_STATUSES.includes(status as AcademicProgramStatus)) {
      throw new BadRequestException("Unsupported academic program status.");
    }
    const filter: Filter<AcademicProgramDocument> = status === "all" ? {} : { status: status as AcademicProgramStatus };
    const items = await this.programs.find(filter).sort({ name: 1, _id: 1 }).limit(safeLimit).toArray();
    return { items, limit: safeLimit };
  }

  async getProgram(programId: string): Promise<AcademicProgramDocument> {
    this.authorize("academic.program.read", { type: "academic-program", id: programId });
    const program = await this.programs.findOne({ _id: programId });
    if (!program) throw new NotFoundException("Academic program was not found.");
    return program;
  }

  async createProgram(input: CreateAcademicProgramInput): Promise<AcademicProgramDocument> {
    validateCreateAcademicProgram(input);
    this.authorize("academic.program.create");
    const context = this.tenantContext.require();
    try {
      return await this.mongo.withTransaction(async session => {
        await this.activeDepartment(input.departmentId, session);
        const now = new Date();
        const program: AcademicProgramDocument = {
          _id: randomUUID(),
          tenantId: context.tenantId,
          code: input.code,
          name: input.name.trim(),
          departmentId: input.departmentId,
          awardLevel: input.awardLevel,
          durationTerms: input.durationTerms,
          status: "draft",
          version: 1,
          curriculumGuardRevision: 0,
          createdBy: context.subjectId,
          updatedBy: context.subjectId,
          createdAt: now,
          updatedAt: now
        };
        await this.programs.insertOne(program, session);
        await this.outbox.append({
          eventType: "academic.program.created",
          schemaVersion: 1,
          aggregateType: "academic-program",
          aggregateId: program._id,
          payload: { programId: program._id, code: program.code, status: program.status, actorSubjectId: context.subjectId }
        }, session);
        return program;
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) throw new ConflictException("An academic program with this tenant code already exists.");
      throw error;
    }
  }

  async updateProgram(programId: string, input: UpdateAcademicProgramInput): Promise<AcademicProgramDocument> {
    validateUpdateAcademicProgram(input);
    this.authorize("academic.program.update", { type: "academic-program", id: programId });
    const context = this.tenantContext.require();
    return this.conflictOnDuplicateKey(this.mongo.withTransaction(async session => {
      const current = await this.programs.findOne({ _id: programId }, session);
      if (!current) throw new NotFoundException("Academic program was not found.");
      if (current.status !== "draft") throw new ConflictException("Only draft academic programs can be edited.");
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) throw new ConflictException("The academic program changed. Reload and retry.");
      await this.activeDepartment(input.departmentId, session);
      const updatedAt = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const result = await this.programs.updateOne(
        { _id: programId, status: "draft", updatedAt: current.updatedAt },
        { $set: {
          code: input.code, name: input.name.trim(), departmentId: input.departmentId,
          awardLevel: input.awardLevel, durationTerms: input.durationTerms,
          updatedBy: context.subjectId, updatedAt
        }, $inc: { version: 1 } },
        session
      );
      if (result.modifiedCount !== 1) throw new ConflictException("The academic program changed concurrently; reload and retry.");
      await this.outbox.append({
        eventType: "academic.program.updated",
        schemaVersion: 1,
        aggregateType: "academic-program",
        aggregateId: programId,
        payload: { programId, version: current.version + 1, actorSubjectId: context.subjectId }
      }, session);
      return {
        ...current,
        code: input.code,
        name: input.name.trim(),
        departmentId: input.departmentId,
        awardLevel: input.awardLevel,
        durationTerms: input.durationTerms,
        version: current.version + 1,
        updatedBy: context.subjectId,
        updatedAt
      };
    }), "An academic program with this tenant code already exists.");
  }

  async activateProgram(programId: string, input: CurriculumLifecycleInput): Promise<AcademicProgramDocument> {
    validateProgramLifecycle(input);
    this.authorize("academic.program.activate", { type: "academic-program", id: programId });
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async session => {
      const current = await this.programs.findOne({ _id: programId }, session);
      if (!current) throw new NotFoundException("Academic program was not found.");
      if (current.status !== "draft") throw new ConflictException("Only draft academic programs can be activated.");
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) throw new ConflictException("The academic program changed. Reload and retry.");
      await this.activeDepartment(current.departmentId, session);
      const updatedAt = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const result = await this.programs.updateOne(
        { _id: programId, status: "draft", updatedAt: current.updatedAt },
        { $set: { status: "active", updatedBy: context.subjectId, updatedAt }, $inc: { version: 1 } },
        session
      );
      if (result.modifiedCount !== 1) throw new ConflictException("The academic program changed concurrently; reload and retry.");
      await this.outbox.append({
        eventType: "academic.program.activated",
        schemaVersion: 1,
        aggregateType: "academic-program",
        aggregateId: programId,
        payload: { programId, actorSubjectId: context.subjectId }
      }, session);
      return { ...current, status: "active", version: current.version + 1, updatedBy: context.subjectId, updatedAt };
    });
  }

  async archiveProgram(programId: string, input: ArchiveAcademicProgramInput): Promise<AcademicProgramDocument> {
    validateArchiveAcademicProgram(input);
    this.authorize("academic.program.archive", { type: "academic-program", id: programId });
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async session => {
      const current = await this.programs.findOne({ _id: programId }, session);
      if (!current) throw new NotFoundException("Academic program was not found.");
      if (current.status !== "active") throw new ConflictException("Only active academic programs can be archived.");
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) throw new ConflictException("The academic program changed. Reload and retry.");
      const dependent = await this.curricula.find({ programId, status: { $in: ["draft", "published"] } }, session).limit(1).toArray();
      if (dependent.length) throw new ConflictException("Retire or remove all draft/published curriculum versions before archiving this program.");
      const updatedAt = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const result = await this.programs.updateOne(
        { _id: programId, status: "active", updatedAt: current.updatedAt },
        { $set: { status: "archived", updatedBy: context.subjectId, updatedAt }, $inc: { version: 1, curriculumGuardRevision: 1 } },
        session
      );
      if (result.modifiedCount !== 1) throw new ConflictException("The academic program changed concurrently; reload and retry.");
      await this.outbox.append({
        eventType: "academic.program.archived",
        schemaVersion: 1,
        aggregateType: "academic-program",
        aggregateId: programId,
        payload: { programId, reason: input.reason.trim(), actorSubjectId: context.subjectId }
      }, session);
      return { ...current, status: "archived", version: current.version + 1, curriculumGuardRevision: current.curriculumGuardRevision + 1, updatedBy: context.subjectId, updatedAt };
    });
  }

  async listCurricula(programId: string, status = "all", limit = 100): Promise<{ programId: string; items: AcademicCurriculumDocument[]; limit: number }> {
    this.authorize("academic.curriculum.read", { type: "academic-program", id: programId });
    const safeLimit = this.normalizeLimit(limit);
    if (status !== "all" && !CURRICULUM_STATUSES.includes(status as AcademicCurriculumStatus)) {
      throw new BadRequestException("Unsupported curriculum status.");
    }
    const program = await this.programs.findOne({ _id: programId });
    if (!program) throw new NotFoundException("Academic program was not found.");
    const filter: Filter<AcademicCurriculumDocument> = status === "all"
      ? { programId }
      : { programId, status: status as AcademicCurriculumStatus };
    const items = await this.curricula.find(filter).sort({ version: -1, _id: 1 }).limit(safeLimit).toArray();
    return { programId, items, limit: safeLimit };
  }

  async createCurriculum(programId: string, input: CreateAcademicCurriculumInput): Promise<AcademicCurriculumDocument> {
    validateCreateAcademicCurriculum(input);
    this.authorize("academic.curriculum.create", { type: "academic-program", id: programId });
    const context = this.tenantContext.require();
    return this.conflictOnDuplicateKey(this.mongo.withTransaction(async session => {
      const program = await this.activeProgram(programId, session);
      const { effectiveTermId } = await this.effectiveTerm(input.calendarId, input.termCode, session);
      const resolved = await this.resolveRequirements(program, input, session);
      const latest = await this.curricula.find({ programId }, session).sort({ version: -1 }).limit(1).toArray();
      const version = (latest[0]?.version ?? 0) + 1;
      const guardUpdate = await this.programs.updateOne(
        { _id: programId, status: "active", curriculumGuardRevision: program.curriculumGuardRevision },
        { $inc: { curriculumGuardRevision: 1 } },
        session
      );
      if (guardUpdate.modifiedCount !== 1) {
        throw new ConflictException("The academic program changed while a curriculum version was being created; reload and retry.");
      }
      const now = new Date();
      const curriculum: AcademicCurriculumDocument = {
        _id: randomUUID(),
        tenantId: context.tenantId,
        programId,
        version,
        name: input.name.trim(),
        calendarId: input.calendarId,
        termCode: input.termCode,
        effectiveTermId,
        requirements: resolved.requirements,
        totalCredits: resolved.totalCredits,
        status: "draft",
        createdBy: context.subjectId,
        updatedBy: context.subjectId,
        createdAt: now,
        updatedAt: now
      };
      await this.curricula.insertOne(curriculum, session);
      await this.outbox.append({
        eventType: "academic.curriculum.draft.created",
        schemaVersion: 1,
        aggregateType: "academic-curriculum",
        aggregateId: curriculum._id,
        payload: { programId, curriculumId: curriculum._id, version, requirementCount: curriculum.requirements.length, totalCredits: curriculum.totalCredits, actorSubjectId: context.subjectId }
      }, session);
      return curriculum;
    }), "A curriculum version was created concurrently; reload the latest version and retry.");
  }

  async updateCurriculum(programId: string, curriculumId: string, input: UpdateAcademicCurriculumInput): Promise<AcademicCurriculumDocument> {
    validateUpdateAcademicCurriculum(input);
    this.authorize("academic.curriculum.update", { type: "academic-curriculum", id: curriculumId });
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async session => {
      const program = await this.activeProgram(programId, session);
      const current = await this.curricula.findOne({ _id: curriculumId, programId }, session);
      if (!current) throw new NotFoundException("Academic curriculum version was not found.");
      if (current.status !== "draft") throw new ConflictException("Only draft curriculum versions can be edited.");
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) throw new ConflictException("The curriculum version changed. Reload and retry.");
      const { effectiveTermId } = await this.effectiveTerm(input.calendarId, input.termCode, session);
      const resolved = await this.resolveRequirements(program, input, session);
      const updatedAt = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const result = await this.curricula.updateOne(
        { _id: curriculumId, programId, status: "draft", updatedAt: current.updatedAt },
        { $set: {
          name: input.name.trim(), calendarId: input.calendarId, termCode: input.termCode,
          effectiveTermId, requirements: resolved.requirements, totalCredits: resolved.totalCredits,
          updatedBy: context.subjectId, updatedAt
        } },
        session
      );
      if (result.modifiedCount !== 1) throw new ConflictException("The curriculum version changed concurrently; reload and retry.");
      await this.outbox.append({
        eventType: "academic.curriculum.draft.updated",
        schemaVersion: 1,
        aggregateType: "academic-curriculum",
        aggregateId: curriculumId,
        payload: { programId, curriculumId, version: current.version, actorSubjectId: context.subjectId }
      }, session);
      return {
        ...current, name: input.name.trim(), calendarId: input.calendarId, termCode: input.termCode,
        effectiveTermId, requirements: resolved.requirements, totalCredits: resolved.totalCredits,
        updatedBy: context.subjectId, updatedAt
      };
    });
  }

  async publishCurriculum(programId: string, curriculumId: string, input: CurriculumLifecycleInput): Promise<AcademicCurriculumDocument> {
    validateCurriculumLifecycle(input);
    this.authorize("academic.curriculum.publish", { type: "academic-curriculum", id: curriculumId });
    const context = this.tenantContext.require();
    return this.conflictOnDuplicateKey(this.mongo.withTransaction(async session => {
      const program = await this.activeProgram(programId, session);
      const current = await this.curricula.findOne({ _id: curriculumId, programId }, session);
      if (!current) throw new NotFoundException("Academic curriculum version was not found.");
      if (current.status !== "draft") throw new ConflictException("Only draft curriculum versions can be published.");
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) throw new ConflictException("The curriculum version changed. Reload and retry.");
      const { effectiveTermId } = await this.effectiveTerm(current.calendarId, current.termCode, session);
      const resolved = await this.resolveRequirements(program, {
        name: current.name, calendarId: current.calendarId, termCode: current.termCode,
        requirements: current.requirements.map(item => ({
          courseId: item.courseId, requirementType: item.requirementType, termSequence: item.termSequence
        }))
      }, session);
      const published = await this.curricula.find({ programId, status: "published" }, session).limit(1).toArray();
      if (published.length) throw new ConflictException("Retire the current published curriculum version before publishing its replacement.");
      const now = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const result = await this.curricula.updateOne(
        { _id: curriculumId, programId, status: "draft", updatedAt: current.updatedAt },
        { $set: {
          status: "published", effectiveTermId, requirements: resolved.requirements,
          totalCredits: resolved.totalCredits, publishedAt: now, publishedBy: context.subjectId,
          updatedBy: context.subjectId, updatedAt: now
        } },
        session
      );
      if (result.modifiedCount !== 1) throw new ConflictException("The curriculum version changed concurrently; reload and retry.");
      await this.outbox.append({
        eventType: "academic.curriculum.published",
        schemaVersion: 1,
        aggregateType: "academic-curriculum",
        aggregateId: curriculumId,
        payload: { programId, curriculumId, version: current.version, effectiveTermId, totalCredits: resolved.totalCredits, actorSubjectId: context.subjectId }
      }, session);
      return {
        ...current, status: "published", effectiveTermId, requirements: resolved.requirements,
        totalCredits: resolved.totalCredits, publishedAt: now, publishedBy: context.subjectId,
        updatedBy: context.subjectId, updatedAt: now
      };
    }), "Another curriculum version was published concurrently; reload and retire the current version before retrying.");
  }

  async retireCurriculum(programId: string, curriculumId: string, input: RetireAcademicCurriculumInput): Promise<AcademicCurriculumDocument> {
    validateRetireAcademicCurriculum(input);
    this.authorize("academic.curriculum.retire", { type: "academic-curriculum", id: curriculumId });
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async session => {
      const current = await this.curricula.findOne({ _id: curriculumId, programId }, session);
      if (!current) throw new NotFoundException("Academic curriculum version was not found.");
      if (current.status !== "published") throw new ConflictException("Only published curriculum versions can be retired.");
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) throw new ConflictException("The curriculum version changed. Reload and retry.");
      const now = new Date(Math.max(Date.now(), current.updatedAt.getTime() + 1));
      const result = await this.curricula.updateOne(
        { _id: curriculumId, programId, status: "published", updatedAt: current.updatedAt },
        { $set: {
          status: "retired", retiredAt: now, retiredBy: context.subjectId,
          retirementReason: input.reason.trim(), updatedBy: context.subjectId, updatedAt: now
        } },
        session
      );
      if (result.modifiedCount !== 1) throw new ConflictException("The curriculum version changed concurrently; reload and retry.");
      await this.outbox.append({
        eventType: "academic.curriculum.retired",
        schemaVersion: 1,
        aggregateType: "academic-curriculum",
        aggregateId: curriculumId,
        payload: { programId, curriculumId, version: current.version, reason: input.reason.trim(), actorSubjectId: context.subjectId }
      }, session);
      return {
        ...current, status: "retired", retiredAt: now, retiredBy: context.subjectId,
        retirementReason: input.reason.trim(), updatedBy: context.subjectId, updatedAt: now
      };
    });
  }
}
