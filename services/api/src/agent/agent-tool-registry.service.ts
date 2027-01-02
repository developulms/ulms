import { BadRequestException, Injectable } from "@nestjs/common";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { CourseOfferingService } from "../academic/course-offering.service";
import { AcademicCurriculumService } from "../academic/curriculum.service";
import { AcademicCalendarService } from "../academic/academic-calendar.service";
import { AcademicOrganizationService } from "../academic/academic-organization.service";
import { GradebookService } from "../academic/gradebook.service";
import { AdmissionsService } from "../admissions/admissions.service";
import { InstitutionalResourceService } from "../academic/institutional-resource.service";
import { LearningService } from "../learning/learning.service";
import { LibraryService } from "../library/library.service";

const TOOL_ID = "academic.courses.list";
const CALENDAR_TOOL_ID = "academic.calendars.list";
const CURRICULUM_TOOL_ID = "academic.curricula.list";
const OFFERING_TOOL_ID = "academic.course-offerings.list";
const ORGANIZATION_TOOL_ID = "academic.organizations.list";
const PROGRAMMES_TOOL_ID = "academic.programmes.list";
const ASSESSMENT_TOOL_ID = "academic.gradebook.assessments.list";
const ADMISSIONS_INTAKE_TOOL_ID = "admissions.intakes.list";
const MY_ENROLLMENTS_TOOL_ID = "academic.enrollments.mine.list";
const LEARNING_ASSIGNMENT_TOOL_ID = "learning.assignments.list";
const MY_ASSIGNMENTS_TOOL_ID = "learning.assignments.mine.list";
const LEARNING_SUBMISSIONS_TOOL_ID = "learning.submissions.list";
const LIBRARY_CATALOG_SEARCH_TOOL_ID = "library.catalog.search";
const OFFERING_STATUSES = ["draft", "active", "closed", "completed", "cancelled"] as const;
const COURSE_STATUSES = ["draft", "active", "archived"] as const;

type CourseStatus = typeof COURSE_STATUSES[number];

function inputRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new BadRequestException("Tool input must be a JSON object.");
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new BadRequestException("Tool input must be a plain JSON object.");
  }
  return value as Record<string, unknown>;
}

@Injectable()
export class AgentToolRegistryService {
  constructor(
    private readonly courses: CourseOfferingService,
    private readonly curricula: AcademicCurriculumService,
    private readonly calendars: AcademicCalendarService,
    private readonly organizations: AcademicOrganizationService,
    private readonly gradebook: GradebookService,
    private readonly admissions: AdmissionsService,
    private readonly enrollments: InstitutionalResourceService,
    private readonly learning: LearningService,
    private readonly library: LibraryService,
    private readonly tenantContext: TenantContextService,
    private readonly mongo: MongoService,
    private readonly outbox: OutboxWriter
  ) {}

  isApprovalRequired(toolId: string): boolean {
    const tool = this.listTools().find(candidate => candidate.id === toolId);
    return Boolean(tool && tool.sideEffect && tool.requiresApproval === true);
  }

  listTools() {
    return [{
      id: TOOL_ID,
      title: "List academic courses",
      description: "Read academic courses in the authenticated institution. Requires academic.course.read.",
      sideEffect: false,
      requiresApproval: false,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          status: { type: "string", enum: ["all", ...COURSE_STATUSES], default: "all" },
          limit: { type: "integer", minimum: 1, maximum: 100, default: 50 }
        }
      }
    }, {
      id: CURRICULUM_TOOL_ID,
      title: "List academic programme curricula",
      description: "Read versioned curriculum summaries for an active academic programme in the authenticated institution. Requires academic.curriculum.read.",
      sideEffect: false,
      requiresApproval: false,
      inputSchema: {
        type: "object", additionalProperties: false,
        required: ["programId"],
        properties: {
          programId: { type: "string", minLength: 1, maxLength: 128 },
          limit: { type: "integer", minimum: 1, maximum: 50, default: 20 }
        }
      }
    }, {
      id: CALENDAR_TOOL_ID,
      title: "List academic calendars",
      description: "Read academic calendars and term schedules in the authenticated institution. Requires academic.calendar.read.",
      sideEffect: false,
      requiresApproval: false,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: { limit: { type: "integer", minimum: 1, maximum: 100, default: 25 } }
      }
    }, {
      id: OFFERING_TOOL_ID,
      title: "List academic course offerings",
      description: "Read course offerings and their academic term assignments in the authenticated institution. Requires academic.course-offering.read.",
      sideEffect: false,
      requiresApproval: false,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          status: { type: "string", enum: ["all", ...OFFERING_STATUSES], default: "all" },
          limit: { type: "integer", minimum: 1, maximum: 100, default: 50 }
        }
      }
    }, {
      id: ORGANIZATION_TOOL_ID,
      title: "List academic organizations",
      description: "Read campus, faculty, school and department units in the authenticated institution. Requires academic.organization.read.",
      sideEffect: false,
      requiresApproval: false,
      inputSchema: {
        type: "object", additionalProperties: false,
        properties: {
          parentId: { type: "string", minLength: 1, maxLength: 128 },
          status: { type: "string", enum: ["active", "archived"], default: "active" },
          limit: { type: "integer", minimum: 1, maximum: 100, default: 100 }
        }
      }
    }, {
      id: PROGRAMMES_TOOL_ID,
      title: "List academic programmes",
      description: "Read active academic programme registrations in the authenticated institution. Requires academic.resource.read.",
      sideEffect: false,
      requiresApproval: false,
      inputSchema: {
        type: "object", additionalProperties: false,
        properties: { limit: { type: "integer", minimum: 1, maximum: 100, default: 50 } }
      }
    }, {
      id: ASSESSMENT_TOOL_ID,
      title: "List gradebook assessments",
      description: "Read assessment definitions and publication status for a course offering in the authenticated institution. Requires academic.gradebook.read.",
      sideEffect: false,
      requiresApproval: false,
      inputSchema: {
        type: "object", additionalProperties: false,
        required: ["courseOfferingId"],
        properties: {
          courseOfferingId: { type: "string", minLength: 1, maxLength: 128 },
          limit: { type: "integer", minimum: 1, maximum: 25, default: 25 }
        }
      }
    }, {
      id: ADMISSIONS_INTAKE_TOOL_ID,
      title: "List admissions intakes",
      description: "Read admissions intake windows and eligibility criteria in the authenticated institution. Requires admissions.intake.read.",
      sideEffect: false,
      requiresApproval: false,
      inputSchema: {
        type: "object", additionalProperties: false,
        properties: {
          programId: { type: "string", minLength: 1, maxLength: 128 },
          status: { type: "string", enum: ["all", "draft", "open", "closed"], default: "all" },
          limit: { type: "integer", minimum: 1, maximum: 50, default: 25 }
        }
      }
    }, {
      id: MY_ENROLLMENTS_TOOL_ID,
      title: "List my course enrolments",
      description: "Read only the authenticated student's own active and archived course enrolments. Requires an active student identity link and academic.enrollment.self.read.",
      sideEffect: false,
      requiresApproval: false,
      inputSchema: { type: "object", additionalProperties: false, properties: {} }
    }, {
      id: LEARNING_ASSIGNMENT_TOOL_ID,
      title: "List learning assignments",
      description: "Read assignments for an active course offering in the authenticated institution. Requires learning.assignment.read.",
      sideEffect: false,
      requiresApproval: false,
      inputSchema: {
        type: "object", additionalProperties: false,
        required: ["courseOfferingId"],
        properties: {
          courseOfferingId: { type: "string", minLength: 1, maxLength: 128 },
          limit: { type: "integer", minimum: 1, maximum: 5, default: 5 }
        }
      }
    }, {
      id: MY_ASSIGNMENTS_TOOL_ID,
      title: "List my learning assignments",
      description: "Read published and closed assignments for the authenticated student's active course enrolments, including only that student's own submission status and feedback. Requires learning.assignment.self.read.",
      sideEffect: false,
      requiresApproval: false,
      inputSchema: { type: "object", additionalProperties: false, properties: {} }
    }, {
      id: LEARNING_SUBMISSIONS_TOOL_ID,
      title: "List submissions for my assignment",
      description: "Read student submissions for an assignment created by the authenticated instructor. Requires learning.submission.review and assignment ownership.",
      sideEffect: false,
      requiresApproval: false,
      inputSchema: {
        type: "object", additionalProperties: false,
        required: ["assignmentId"],
        properties: { assignmentId: { type: "string", minLength: 1, maxLength: 128 } }
      }
    }, {
      id: LIBRARY_CATALOG_SEARCH_TOOL_ID,
      title: "Search the institutional library catalogue",
      description: "Search active library catalogue records in the authenticated institution. Requires library.catalog.read.",
      sideEffect: false,
      requiresApproval: false,
      inputSchema: {
        type: "object", additionalProperties: false,
        properties: {
          query: { type: "string", minLength: 1, maxLength: 120 },
          materialType: { type: "string", enum: ["book", "journal", "thesis", "media", "digital"] },
          limit: { type: "integer", minimum: 1, maximum: 50, default: 20 }
        }
      }
    }, {
      id: "learning.assignment.create_draft",
      title: "Create a draft learning assignment",
      description: "Create an unpublished draft assignment for an active course offering. This action always requires independent human approval and the requester must still hold learning.assignment.manage when it executes.",
      sideEffect: true,
      requiresApproval: true,
      inputSchema: {
        type: "object", additionalProperties: false,
        required: ["courseOfferingId", "title", "instructions"],
        properties: {
          courseOfferingId: { type: "string", minLength: 1, maxLength: 128 },
          title: { type: "string", minLength: 3, maxLength: 160 },
          instructions: { type: "string", minLength: 1, maxLength: 4096 },
          dueAt: { type: "string", format: "date-time" }
        }
      }
    }];
  }

  async execute(toolId: string, rawInput: unknown) {
    if (toolId === "learning.assignment.create_draft") {
      throw new BadRequestException("This side-effecting action must be requested, independently approved and executed through the approval workflow.");
    }
    if (toolId === LIBRARY_CATALOG_SEARCH_TOOL_ID) {
      const input = inputRecord(rawInput);
      if (Object.keys(input).some(key => !["query", "materialType", "limit"].includes(key))) {
        throw new BadRequestException("The library catalogue search tool received unsupported input properties.");
      }
      const query = input.query;
      const materialType = input.materialType;
      const limit = input.limit === undefined ? 20 : input.limit;
      if (query !== undefined && (typeof query !== "string" || query.trim().length < 1 || query.trim().length > 120)) {
        throw new BadRequestException("The library catalogue search query must contain 1–120 characters.");
      }
      if (materialType !== undefined && !["book", "journal", "thesis", "media", "digital"].includes(String(materialType))) {
        throw new BadRequestException("The library catalogue material type filter is invalid.");
      }
      if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 50) {
        throw new BadRequestException("The library catalogue result limit must be between 1 and 50.");
      }
      const result = await this.library.list({
        ...(query === undefined ? {} : { query: query.trim() }),
        ...(materialType === undefined ? {} : { materialType: String(materialType) }),
        limit: String(limit)
      });
      const context = this.tenantContext.require();
      await this.mongo.withTransaction(async session => {
        await this.outbox.append({
          eventType: "agent.tool.executed", schemaVersion: 1, aggregateType: "agent_tool",
          aggregateId: LIBRARY_CATALOG_SEARCH_TOOL_ID,
          payload: { toolId: LIBRARY_CATALOG_SEARCH_TOOL_ID, tenantId: context.tenantId, actorSubjectId: context.subjectId, resultCount: result.items.length, sideEffect: false }
        }, session);
      });
      return {
        toolId: LIBRARY_CATALOG_SEARCH_TOOL_ID,
        items: result.items.slice(0, limit).map(item => ({
          id: item._id, accessionNumber: item.accessionNumber, title: item.title,
          creators: item.creators, materialType: item.materialType,
          ...(item.isbn ? { isbn: item.isbn } : {}),
          subjects: item.subjects,
          ...(item.publicationYear !== undefined ? { publicationYear: item.publicationYear } : {}),
          status: item.status, updatedAt: item.updatedAt.toISOString()
        })),
        limit
      };
    }
    if (toolId === LEARNING_SUBMISSIONS_TOOL_ID) {
      const input = inputRecord(rawInput);
      if (Object.keys(input).some(key => key !== "assignmentId")) {
        throw new BadRequestException("The learning submissions tool received unsupported input properties.");
      }
      const assignmentId = input.assignmentId;
      if (typeof assignmentId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(assignmentId)) {
        throw new BadRequestException("A valid assignment identifier is required.");
      }
      const result = await this.learning.listSubmissions(assignmentId);
      const context = this.tenantContext.require();
      await this.mongo.withTransaction(async session => {
        await this.outbox.append({
          eventType: "agent.tool.executed", schemaVersion: 1, aggregateType: "agent_tool",
          aggregateId: LEARNING_SUBMISSIONS_TOOL_ID,
          payload: { toolId: LEARNING_SUBMISSIONS_TOOL_ID, tenantId: context.tenantId, actorSubjectId: context.subjectId, assignmentId, resultCount: result.items.length, sideEffect: false }
        }, session);
      });
      const clip = (value: unknown, max: number) => typeof value === "string" ? value.slice(0, max) : "";
      return { toolId: LEARNING_SUBMISSIONS_TOOL_ID, assignmentId,
        items: result.items.slice(0, 10).map(item => ({
          id: item._id, assignmentId: item.assignmentId, courseOfferingId: item.courseOfferingId,
          responseText: clip(item.responseText, 2000), status: item.status, attempt: item.attempt,
          feedback: item.feedback ? clip(item.feedback, 500) : null,
          reviewedAt: item.reviewedAt ?? null, createdAt: item.createdAt, updatedAt: item.updatedAt
        })), limit: 10 };
    }
    if (toolId === MY_ASSIGNMENTS_TOOL_ID) {
      const input = inputRecord(rawInput);
      if (Object.keys(input).length !== 0) throw new BadRequestException("The self-assignment tool does not accept input properties.");
      const result = await this.learning.listMyAssignments();
      const context = this.tenantContext.require();
      await this.mongo.withTransaction(async session => {
        await this.outbox.append({
          eventType: "agent.tool.executed", schemaVersion: 1, aggregateType: "agent_tool",
          aggregateId: MY_ASSIGNMENTS_TOOL_ID,
          payload: { toolId: MY_ASSIGNMENTS_TOOL_ID, tenantId: context.tenantId, actorSubjectId: context.subjectId, resultCount: Math.min(result.items.length, 5), sideEffect: false }
        }, session);
      });
      const clip = (value: unknown, max: number) => typeof value === "string" ? value.slice(0, max) : "";
      return { toolId: MY_ASSIGNMENTS_TOOL_ID, items: result.items.slice(0, 5).map(item => ({
        id: item._id, courseOfferingId: item.courseOfferingId,
        title: clip(item.title, 160), instructions: clip(item.instructions, 800),
        dueAt: item.dueAt ?? null, status: item.status,
        createdAt: item.createdAt, updatedAt: item.updatedAt,
        submission: item.submission ? {
          id: item.submission._id, responseText: clip(item.submission.responseText, 1200),
          status: item.submission.status, attempt: item.submission.attempt,
          feedback: item.submission.feedback ? clip(item.submission.feedback, 400) : null,
          reviewedAt: item.submission.reviewedAt ?? null,
          updatedAt: item.submission.updatedAt
        } : null
      })), limit: 5 };
    }
    if (toolId === LEARNING_ASSIGNMENT_TOOL_ID) {
      const input = inputRecord(rawInput);
      if (Object.keys(input).some(key => key !== "courseOfferingId" && key !== "limit")) {
        throw new BadRequestException("The learning assignment tool received unsupported input properties.");
      }
      const courseOfferingId = input.courseOfferingId;
      const limit = input.limit === undefined ? 5 : input.limit;
      if (typeof courseOfferingId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(courseOfferingId)) {
        throw new BadRequestException("A valid course offering identifier is required.");
      }
      if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 5) {
        throw new BadRequestException("The learning assignment result limit must be between 1 and 5.");
      }
      const result = await this.learning.listAssignments(courseOfferingId);
      const context = this.tenantContext.require();
      await this.mongo.withTransaction(async session => {
        await this.outbox.append({
          eventType: "agent.tool.executed", schemaVersion: 1, aggregateType: "agent_tool",
          aggregateId: LEARNING_ASSIGNMENT_TOOL_ID,
          payload: { toolId: LEARNING_ASSIGNMENT_TOOL_ID, tenantId: context.tenantId, actorSubjectId: context.subjectId, resultCount: Math.min(result.items.length, limit), sideEffect: false }
        }, session);
      });
      return { toolId: LEARNING_ASSIGNMENT_TOOL_ID, courseOfferingId,
        items: result.items.slice(0, limit).map(item => ({
          id: item._id, courseOfferingId: item.courseOfferingId, title: item.title,
          instructions: item.instructions.slice(0, 800), dueAt: item.dueAt,
          status: item.status, updatedAt: item.updatedAt
        })), limit };
    }
    if (toolId === MY_ENROLLMENTS_TOOL_ID) {
      const input = inputRecord(rawInput);
      if (Object.keys(input).length !== 0) throw new BadRequestException("The self-enrolment tool does not accept input properties.");
      const result = await this.enrollments.listMyEnrollments();
      return { toolId: MY_ENROLLMENTS_TOOL_ID, items: result.items.map(item => ({
        resourceId: item.resourceId, displayName: item.displayName,
        parentResourceType: item.parentResourceType, parentResourceId: item.parentResourceId,
        status: item.status, createdAt: item.createdAt, updatedAt: item.updatedAt
      })), limit: result.limit };
    }
    if (toolId === ADMISSIONS_INTAKE_TOOL_ID) {
      const input = inputRecord(rawInput);
      if (Object.keys(input).some(key => !["programId", "status", "limit"].includes(key))) {
        throw new BadRequestException("The admissions intake tool received unsupported input properties.");
      }
      const programId = input.programId;
      const status = input.status === undefined || input.status === "all" ? undefined : input.status;
      const limit = input.limit === undefined ? 25 : input.limit;
      if (programId !== undefined && (typeof programId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(programId))) {
        throw new BadRequestException("A valid academic programme identifier is required.");
      }
      if (status !== undefined && (typeof status !== "string" || !["draft", "open", "closed"].includes(status))) {
        throw new BadRequestException("The admissions intake status filter is invalid.");
      }
      if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 50) {
        throw new BadRequestException("The admissions intake result limit must be between 1 and 50.");
      }
      const result = await this.admissions.listIntakes({ programId: programId as string | undefined, status: status as string | undefined, limit });
      const context = this.tenantContext.require();
      await this.mongo.withTransaction(async session => {
        await this.outbox.append({
          eventType: "agent.tool.executed", schemaVersion: 1, aggregateType: "agent_tool",
          aggregateId: ADMISSIONS_INTAKE_TOOL_ID,
          payload: { toolId: ADMISSIONS_INTAKE_TOOL_ID, tenantId: context.tenantId, actorSubjectId: context.subjectId, resultCount: result.items.length, sideEffect: false }
        }, session);
      });
      return { toolId: ADMISSIONS_INTAKE_TOOL_ID, items: result.items.map(item => ({
        id: item._id, programId: item.programId, code: item.code, name: item.name,
        opensAt: item.opensAt, closesAt: item.closesAt,
        minimumQualificationScore: item.minimumQualificationScore,
        acceptedQualificationCodes: item.acceptedQualificationCodes,
        status: item.status, updatedAt: item.updatedAt
      })), limit };
    }
    if (toolId === ASSESSMENT_TOOL_ID) {
      const input = inputRecord(rawInput);
      if (Object.keys(input).some(key => key !== "courseOfferingId" && key !== "limit")) {
        throw new BadRequestException("The gradebook assessment tool received unsupported input properties.");
      }
      const courseOfferingId = input.courseOfferingId;
      const limit = input.limit === undefined ? 25 : input.limit;
      if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 25) {
        throw new BadRequestException("The gradebook assessment result limit must be between 1 and 25.");
      }
      if (typeof courseOfferingId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(courseOfferingId)) {
        throw new BadRequestException("A valid course offering identifier is required.");
      }
      const result = await this.gradebook.listAssessments(courseOfferingId);
      const context = this.tenantContext.require();
      await this.mongo.withTransaction(async session => {
        await this.outbox.append({
          eventType: "agent.tool.executed", schemaVersion: 1, aggregateType: "agent_tool",
          aggregateId: ASSESSMENT_TOOL_ID,
          payload: { toolId: ASSESSMENT_TOOL_ID, tenantId: context.tenantId, actorSubjectId: context.subjectId, resultCount: result.items.length, sideEffect: false }
        }, session);
      });
      return {
        toolId: ASSESSMENT_TOOL_ID,
        courseOfferingId,
        items: result.items.slice(0, limit).map(item => ({
          assessmentId: item._id, name: item.name,
          maxScore: item.maxScore, weightPercentage: item.weightPercentage, status: item.status,
          ...(item.dueAt ? { dueAt: item.dueAt.toISOString() } : {}),
          createdAt: item.createdAt.toISOString(), updatedAt: item.updatedAt.toISOString()
        })),
        limit
      };
    }
    if (toolId === ORGANIZATION_TOOL_ID) {
      const input = inputRecord(rawInput);
      if (Object.keys(input).some(key => !["parentId", "status", "limit"].includes(key))) {
        throw new BadRequestException("The academic organization tool received unsupported input properties.");
      }
      const parentId = input.parentId;
      const status = input.status === undefined ? "active" : input.status;
      const limit = input.limit === undefined ? 100 : input.limit;
      if (parentId !== undefined && (typeof parentId !== "string" || parentId.length < 1 || parentId.length > 128)) {
        throw new BadRequestException("The academic organization parent identifier is invalid.");
      }
      if (status !== "active" && status !== "archived") throw new BadRequestException("The academic organization status is invalid.");
      if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 100) {
        throw new BadRequestException("The academic organization result limit must be between 1 and 100.");
      }
      const items = await this.organizations.listChildren(parentId, status, limit);
      const context = this.tenantContext.require();
      await this.mongo.withTransaction(async session => {
        await this.outbox.append({
          eventType: "agent.tool.executed", schemaVersion: 1, aggregateType: "agent_tool",
          aggregateId: ORGANIZATION_TOOL_ID,
          payload: { toolId: ORGANIZATION_TOOL_ID, tenantId: context.tenantId, actorSubjectId: context.subjectId, resultCount: items.length, sideEffect: false }
        }, session);
      });
      return { toolId: ORGANIZATION_TOOL_ID, items: items.map(item => ({
        id: item._id, code: item.code, name: item.name, type: item.type, parentId: item.parentId,
        ancestorIds: item.ancestorIds, depth: item.depth, status: item.status,
        updatedAt: item.updatedAt.toISOString()
      })), limit };
    }
    if (toolId === PROGRAMMES_TOOL_ID) {
      const input = inputRecord(rawInput);
      if (Object.keys(input).some(key => key !== "limit")) throw new BadRequestException("The academic programmes tool received unsupported input properties.");
      const limit = input.limit === undefined ? 50 : input.limit;
      if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 100) throw new BadRequestException("The academic programme result limit must be between 1 and 100.");
      const context = this.tenantContext.require();
      const result = await this.enrollments.list({ resourceType: "academic_program", status: "active", limit });
      const items = result.items.map(item => ({ id: item.resourceId, name: item.displayName, status: item.status, updatedAt: item.updatedAt.toISOString() }));
      await this.mongo.withTransaction(async session => {
        await this.outbox.append({
          eventType: "agent.tool.executed", schemaVersion: 1, aggregateType: "agent_tool",
          aggregateId: PROGRAMMES_TOOL_ID,
          payload: { toolId: PROGRAMMES_TOOL_ID, tenantId: context.tenantId, actorSubjectId: context.subjectId, resultCount: items.length, sideEffect: false }
        }, session);
      });
      return { toolId: PROGRAMMES_TOOL_ID, items, limit };
    }
    if (toolId === CURRICULUM_TOOL_ID) {
      const input = inputRecord(rawInput);
      if (Object.keys(input).some(key => key !== "programId" && key !== "limit")) {
        throw new BadRequestException("The academic curriculum tool received unsupported input properties.");
      }
      const programId = input.programId;
      const limit = input.limit === undefined ? 20 : input.limit;
      if (typeof programId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(programId)) {
        throw new BadRequestException("A valid academic programme identifier is required.");
      }
      if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 50) {
        throw new BadRequestException("The academic curriculum result limit must be between 1 and 50.");
      }
      const result = await this.curricula.list(programId);
      const items = result.items.slice(0, limit);
      const context = this.tenantContext.require();
      await this.mongo.withTransaction(async session => {
        await this.outbox.append({
          eventType: "agent.tool.executed", schemaVersion: 1, aggregateType: "agent_tool",
          aggregateId: CURRICULUM_TOOL_ID,
          payload: { toolId: CURRICULUM_TOOL_ID, tenantId: context.tenantId, actorSubjectId: context.subjectId,
            programId, resultCount: items.length, sideEffect: false }
        }, session);
      });
      return { toolId: CURRICULUM_TOOL_ID, programId, items: items.map(item => ({
        id: item._id, programId: item.programId, version: item.version, title: item.title,
        description: item.description, effectiveFrom: item.effectiveFrom, effectiveTo: item.effectiveTo,
        requirementCount: item.requirements.length, status: item.status,
        createdAt: item.createdAt.toISOString(), updatedAt: item.updatedAt.toISOString(),
        ...(item.publishedAt ? { publishedAt: item.publishedAt.toISOString() } : {}),
        ...(item.retiredAt ? { retiredAt: item.retiredAt.toISOString() } : {})
      })), limit };
    }
    if (toolId === CALENDAR_TOOL_ID) {
      const input = inputRecord(rawInput);
      if (Object.keys(input).some(key => key !== "limit")) {
        throw new BadRequestException("The academic calendar tool received unsupported input properties.");
      }
      const limit = input.limit === undefined ? 25 : input.limit;
      if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 100) {
        throw new BadRequestException("The academic calendar result limit must be between 1 and 100.");
      }
      const calendars = await this.calendars.list(limit);
      const context = this.tenantContext.require();
      await this.mongo.withTransaction(async session => {
        await this.outbox.append({
          eventType: "agent.tool.executed",
          schemaVersion: 1,
          aggregateType: "agent_tool",
          aggregateId: CALENDAR_TOOL_ID,
          payload: {
            toolId: CALENDAR_TOOL_ID,
            tenantId: context.tenantId,
            actorSubjectId: context.subjectId,
            resultCount: calendars.length,
            sideEffect: false
          }
        }, session);
      });
      return {
        toolId: CALENDAR_TOOL_ID,
        items: calendars.map(calendar => ({
          id: calendar._id,
          academicYearCode: calendar.academicYearCode,
          name: calendar.name,
          timezone: calendar.timezone,
          startDate: calendar.startDate.toISOString(),
          endDate: calendar.endDate.toISOString(),
          status: calendar.status,
          terms: calendar.terms.map(term => ({
            code: term.code,
            name: term.name,
            startDate: term.startDate.toISOString(),
            endDate: term.endDate.toISOString(),
            status: term.status
          }))
        })),
        limit
      };
    }
    if (toolId === OFFERING_TOOL_ID) {
      const input = inputRecord(rawInput);
      if (Object.keys(input).some(key => key !== "status" && key !== "limit")) {
        throw new BadRequestException("The academic course offering tool received unsupported input properties.");
      }
      const status = input.status === undefined ? "all" : input.status;
      const limit = input.limit === undefined ? 50 : input.limit;
      if (typeof status !== "string" || (status !== "all" && !OFFERING_STATUSES.includes(status as typeof OFFERING_STATUSES[number]))) {
        throw new BadRequestException("The academic course offering status filter is invalid.");
      }
      if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 100) {
        throw new BadRequestException("The academic course offering result limit must be between 1 and 100.");
      }
      const result = await this.courses.listOfferings(status, limit);
      const context = this.tenantContext.require();
      await this.mongo.withTransaction(async session => {
        await this.outbox.append({
          eventType: "agent.tool.executed", schemaVersion: 1, aggregateType: "agent_tool",
          aggregateId: OFFERING_TOOL_ID,
          payload: { toolId: OFFERING_TOOL_ID, tenantId: context.tenantId, actorSubjectId: context.subjectId, resultCount: result.items.length, sideEffect: false }
        }, session);
      });
      return {
        toolId: OFFERING_TOOL_ID,
        items: result.items.map(offering => ({
          id: offering._id, code: offering.code, title: offering.title, courseId: offering.courseId,
          academicTermId: offering.academicTermId, organizationId: offering.organizationId,
          status: offering.status, ...(offering.maxEnrollment !== undefined ? { maxEnrollment: offering.maxEnrollment } : {}),
          updatedAt: offering.updatedAt.toISOString()
        })),
        limit: result.limit
      };
    }
    if (toolId !== TOOL_ID) throw new BadRequestException("The requested agent tool is not registered.");
    const input = inputRecord(rawInput);
    if (Object.keys(input).some(key => key !== "status" && key !== "limit")) {
      throw new BadRequestException("The academic course tool received unsupported input properties.");
    }
    const status = input.status === undefined ? "all" : input.status;
    const limit = input.limit === undefined ? 50 : input.limit;
    if (typeof status !== "string" || (status !== "all" && !COURSE_STATUSES.includes(status as CourseStatus))) {
      throw new BadRequestException("The academic course status filter is invalid.");
    }
    if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new BadRequestException("The academic course result limit must be between 1 and 100.");
    }

    // The domain service performs the current user's academic.course.read
    // authorization check and uses the verified AsyncLocalStorage tenant scope.
    const result = await this.courses.listCourses(status, limit);
    const context = this.tenantContext.require();
    await this.mongo.withTransaction(async session => {
      await this.outbox.append({
        eventType: "agent.tool.executed",
        schemaVersion: 1,
        aggregateType: "agent_tool",
        aggregateId: TOOL_ID,
        payload: {
          toolId: TOOL_ID,
          tenantId: context.tenantId,
          actorSubjectId: context.subjectId,
          resultCount: result.items.length,
          sideEffect: false
        }
      }, session);
    });

    return {
      toolId: TOOL_ID,
      items: result.items.map(course => ({
        id: course._id,
        code: course.code,
        title: course.title,
        credits: course.credits,
        status: course.status,
        ...(course.departmentId ? { departmentId: course.departmentId } : {}),
        updatedAt: course.updatedAt.toISOString()
      })),
      limit: result.limit
    };
  }
}
