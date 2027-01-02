import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { AuthorizationService } from "../authorization/authorization.service";
import { SystemWorkerAuditService } from "../system-workers/system-worker-audit.service";
import { SystemWorkerContextService } from "../system-workers/system-worker-context.service";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { AgentWorkerMongoService } from "./agent-worker-mongo.service";
import { AgentWorkerIdentityService } from "./agent-worker-identity.service";

const TOOL_ID = "academic.courses.list";
const CALENDAR_TOOL_ID = "academic.calendars.list";
const OFFERING_TOOL_ID = "academic.course-offerings.list";
const ORGANIZATION_TOOL_ID = "academic.organizations.list";
const PROGRAMMES_TOOL_ID = "academic.programmes.list";
const ASSESSMENT_TOOL_ID = "academic.gradebook.assessments.list";
const ADMISSIONS_INTAKE_TOOL_ID = "admissions.intakes.list";
const CURRICULUM_TOOL_ID = "academic.curricula.list";
const MY_ENROLLMENTS_TOOL_ID = "academic.enrollments.mine.list";
const MY_ASSIGNMENTS_TOOL_ID = "learning.assignments.mine.list";
const LEARNING_SUBMISSIONS_TOOL_ID = "learning.submissions.list";
const LEARNING_ASSIGNMENT_TOOL_ID = "learning.assignments.list";
const LIBRARY_CATALOG_SEARCH_TOOL_ID = "library.catalog.search";
const LIBRARY_MATERIAL_TYPES = ["book", "journal", "thesis", "media", "digital"] as const;
const OFFERING_STATUSES = ["draft", "active", "closed", "completed", "cancelled"] as const;
const STATUSES = ["draft", "active", "archived"] as const;

function parseInput(raw: unknown): { status: string; limit: number } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new BadRequestException("Tool arguments must be a JSON object.");
  }
  const prototype = Object.getPrototypeOf(raw);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new BadRequestException("Tool arguments must be a plain JSON object.");
  }
  const input = raw as Record<string, unknown>;
  if (Object.keys(input).some(key => key !== "status" && key !== "limit")) {
    throw new BadRequestException("Tool arguments contain unsupported properties.");
  }
  const status = input.status === undefined ? "all" : input.status;
  const limit = input.limit === undefined ? 50 : input.limit;
  if (typeof status !== "string" || (status !== "all" && !STATUSES.includes(status as typeof STATUSES[number]))) {
    throw new BadRequestException("The course status filter is invalid.");
  }
  if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new BadRequestException("The course result limit must be between 1 and 100.");
  }
  return { status, limit };
}

@Injectable()
export class AgentWorkerToolExecutorService {
  constructor(
    private readonly mongo: AgentWorkerMongoService,
    private readonly identities: AgentWorkerIdentityService,
    private readonly tenantContext: TenantContextService,
    private readonly authorization: AuthorizationService,
    private readonly workerContext: SystemWorkerContextService,
    private readonly audit: SystemWorkerAuditService
  ) {}

  definitions() {
    return [{
      type: "function" as const,
      function: {
        name: TOOL_ID,
        description: "List academic courses in the authenticated institution. Requires academic.course.read.",
        parameters: {
          type: "object",
          additionalProperties: false,
          properties: {
            status: { type: "string", enum: ["all", ...STATUSES] },
            limit: { type: "integer", minimum: 1, maximum: 100 }
          }
        }
      }
    }, {
      type: "function" as const,
      function: {
        name: CALENDAR_TOOL_ID,
        description: "List academic calendars and term schedules in the authenticated institution. Requires academic.calendar.read.",
        parameters: {
          type: "object",
          additionalProperties: false,
          properties: { limit: { type: "integer", minimum: 1, maximum: 100 } }
        }
      }
    }, {
      type: "function" as const,
      function: {
        name: OFFERING_TOOL_ID,
        description: "List academic course offerings and term assignments in the authenticated institution. Requires academic.course-offering.read.",
        parameters: {
          type: "object", additionalProperties: false,
          properties: {
            status: { type: "string", enum: ["all", ...OFFERING_STATUSES] },
            limit: { type: "integer", minimum: 1, maximum: 100 }
          }
        }
      }
    }, {
      type: "function" as const,
      function: {
        name: ORGANIZATION_TOOL_ID,
        description: "List campus, faculty, school and department units in the authenticated institution. Requires academic.organization.read.",
        parameters: {
          type: "object", additionalProperties: false,
          properties: {
            parentId: { type: "string", minLength: 1, maxLength: 128 },
            status: { type: "string", enum: ["active", "archived"] },
            limit: { type: "integer", minimum: 1, maximum: 100 }
          }
        }
      }
    }, {
      type: "function" as const,
      function: {
        name: PROGRAMMES_TOOL_ID,
        description: "List active academic programme registrations in the authenticated institution. Requires academic.resource.read.",
        parameters: { type: "object", additionalProperties: false, properties: { limit: { type: "integer", minimum: 1, maximum: 100 } } }
      }
    }, {
      type: "function" as const,
      function: {
        name: ASSESSMENT_TOOL_ID,
        description: "List gradebook assessment definitions and publication status for a course offering in the authenticated institution. Requires academic.gradebook.read.",
        parameters: {
          type: "object", additionalProperties: false,
          required: ["courseOfferingId"],
          properties: {
            courseOfferingId: { type: "string", minLength: 1, maxLength: 128 },
            limit: { type: "integer", minimum: 1, maximum: 25 }
          }
        }
      }
    }, {
      type: "function" as const,
      function: {
        name: CURRICULUM_TOOL_ID,
        description: "List versioned curriculum summaries for an active academic programme in the authenticated institution. Requires academic.curriculum.read.",
        parameters: {
          type: "object", additionalProperties: false,
          required: ["programId"],
          properties: {
            programId: { type: "string", minLength: 1, maxLength: 128 },
            limit: { type: "integer", minimum: 1, maximum: 50 }
          }
        }
      }
    }, {
      type: "function" as const,
      function: {
        name: ADMISSIONS_INTAKE_TOOL_ID,
        description: "List admissions intake windows and eligibility criteria in the authenticated institution. Requires admissions.intake.read.",
        parameters: {
          type: "object", additionalProperties: false,
          properties: {
            programId: { type: "string", minLength: 1, maxLength: 128 },
            status: { type: "string", enum: ["all", "draft", "open", "closed"] },
            limit: { type: "integer", minimum: 1, maximum: 50 }
          }
        }
      }
    }, {
      type: "function" as const,
      function: {
        name: LEARNING_ASSIGNMENT_TOOL_ID,
        description: "List assignments for an active course offering in the authenticated institution. Requires learning.assignment.read.",
        parameters: {
          type: "object", additionalProperties: false,
          required: ["courseOfferingId"],
          properties: {
            courseOfferingId: { type: "string", minLength: 1, maxLength: 128 },
            limit: { type: "integer", minimum: 1, maximum: 5 }
          }
        }
      }
    }, {
      type: "function" as const,
      function: {
        name: MY_ENROLLMENTS_TOOL_ID,
        description: "Read only the authenticated student's own active and archived course enrolments. Requires an active student identity link and academic.enrollment.self.read.",
        parameters: { type: "object", additionalProperties: false, properties: {} }
      }
    }, {
      type: "function" as const,
      function: {
        name: MY_ASSIGNMENTS_TOOL_ID,
        description: "Read published and closed assignments for the authenticated student's active course enrolments, including only that student's own submission status and feedback. Requires learning.assignment.self.read.",
        parameters: { type: "object", additionalProperties: false, properties: {} }
      }
    }, {
      type: "function" as const,
      function: {
        name: LEARNING_SUBMISSIONS_TOOL_ID,
        description: "Read student submissions for an assignment created by the authenticated instructor. Requires learning.submission.review and assignment ownership.",
        parameters: {
          type: "object", additionalProperties: false,
          required: ["assignmentId"],
          properties: { assignmentId: { type: "string", minLength: 1, maxLength: 128 } }
        }
      }
    }, {
      type: "function" as const,
      function: {
        name: LIBRARY_CATALOG_SEARCH_TOOL_ID,
        description: "Search active library catalogue records in the authenticated institution. Requires library.catalog.read. Results are institutional catalogue metadata, not independently verified scholarly citations.",
        parameters: {
          type: "object", additionalProperties: false,
          properties: {
            query: { type: "string", minLength: 1, maxLength: 120 },
            materialType: { type: "string", enum: [...LIBRARY_MATERIAL_TYPES] },
            limit: { type: "integer", minimum: 1, maximum: 50 }
          }
        }
      }
    }];
  }

  async execute(toolId: string, rawArguments: unknown, tenantId: string, subjectId: string) {
    if (toolId === LIBRARY_CATALOG_SEARCH_TOOL_ID) {
      if (!rawArguments || typeof rawArguments !== "object" || Array.isArray(rawArguments) ||
          (Object.getPrototypeOf(rawArguments) !== Object.prototype && Object.getPrototypeOf(rawArguments) !== null)) {
        throw new BadRequestException("Tool arguments must be a JSON object.");
      }
      const input = rawArguments as Record<string, unknown>;
      if (Object.keys(input).some(key => !["query", "materialType", "limit"].includes(key))) {
        throw new BadRequestException("Library catalogue search received unsupported input properties.");
      }
      const query = input.query;
      const materialType = input.materialType;
      const limit = input.limit === undefined ? 20 : input.limit;
      if (query !== undefined && (typeof query !== "string" || query.trim().length < 1 || query.length > 120)) {
        throw new BadRequestException("Library search query must contain 1–120 characters.");
      }
      if (materialType !== undefined && (typeof materialType !== "string" ||
          !LIBRARY_MATERIAL_TYPES.includes(materialType as typeof LIBRARY_MATERIAL_TYPES[number]))) {
        throw new BadRequestException("Unsupported library material type filter.");
      }
      if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 50) {
        throw new BadRequestException("The library search result limit must be between 1 and 50.");
      }
      const principal = await this.identities.resolve(subjectId, tenantId);
      if (!principal) throw new ForbiddenException("The user's current tenant membership could not be verified.");
      return this.tenantContext.run({ tenantId, subjectId, principal }, async () => {
        this.authorization.assertCurrentAllowed(
          { type: "library-catalog-list", tenantId },
          "library.catalog.read",
          { requiredPermissions: ["library.catalog.read"] }
        );
        this.workerContext.require();
        this.workerContext.assertPermission("agent.execute");
        this.workerContext.assertPermission("audit.write");
        await this.audit.append("agent.tool.execute", "library-catalog", LIBRARY_CATALOG_SEARCH_TOOL_ID, "started");
        try {
          const filter: Record<string, unknown> = { tenantId, status: "active" };
          if (materialType !== undefined) filter.materialType = materialType;
          if (typeof query === "string") {
            const escaped = query.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            filter.$or = [
              { title: { $regex: escaped, $options: "i" } },
              { accessionNumber: { $regex: escaped, $options: "i" } },
              { creators: { $regex: escaped, $options: "i" } },
              { subjects: { $regex: escaped, $options: "i" } }
            ];
          }
          const rows = await this.mongo.db.collection("library_catalog").find(filter, {
            projection: { _id: 1, accessionNumber: 1, title: 1, creators: 1, materialType: 1,
              isbn: 1, subjects: 1, publicationYear: 1, createdAt: 1, updatedAt: 1 },
            maxTimeMS: 5000
          }).sort({ title: 1, _id: 1 }).limit(limit).toArray();
          const clip = (value: unknown, max: number) => typeof value === "string" ? value.slice(0, max) : "";
          const items = rows.map((row: Record<string, any>) => ({
            id: String(row._id),
            accessionNumber: clip(row.accessionNumber, 64),
            title: clip(row.title, 240),
            creators: Array.isArray(row.creators) ? row.creators.slice(0, 20).map(value => clip(value, 160)) : [],
            materialType: row.materialType,
            ...(typeof row.isbn === "string" ? { isbn: clip(row.isbn, 13) } : {}),
            subjects: Array.isArray(row.subjects) ? row.subjects.slice(0, 30).map(value => clip(value, 80)) : [],
            ...(Number.isInteger(row.publicationYear) ? { publicationYear: row.publicationYear } : {}),
            createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : null,
            updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : null
          }));
          await this.audit.append("agent.tool.execute", "library-catalog", LIBRARY_CATALOG_SEARCH_TOOL_ID, "succeeded");
          return { toolId: LIBRARY_CATALOG_SEARCH_TOOL_ID, items, limit };
        } catch (error) {
          await this.audit.append("agent.tool.execute", "library-catalog", LIBRARY_CATALOG_SEARCH_TOOL_ID, "failed");
          throw error;
        }
      });
    }
    if (toolId === LEARNING_SUBMISSIONS_TOOL_ID) {
      if (!rawArguments || typeof rawArguments !== "object" || Array.isArray(rawArguments) ||
          (Object.getPrototypeOf(rawArguments) !== Object.prototype && Object.getPrototypeOf(rawArguments) !== null)) {
        throw new BadRequestException("Tool arguments must be a JSON object.");
      }
      const input = rawArguments as Record<string, unknown>;
      if (Object.keys(input).some(key => key !== "assignmentId")) {
        throw new BadRequestException("Tool arguments contain unsupported properties.");
      }
      const assignmentId = input.assignmentId;
      if (typeof assignmentId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(assignmentId)) {
        throw new BadRequestException("A valid assignment identifier is required.");
      }
      const principal = await this.identities.resolve(subjectId, tenantId);
      if (!principal) throw new ForbiddenException("The user's current tenant membership could not be verified.");
      return this.tenantContext.run({ tenantId, subjectId, principal }, async () => {
        this.authorization.assertCurrentAllowed(
          { type: "learning-assignment", id: assignmentId, tenantId },
          "learning.submission.review",
          { requiredPermissions: ["learning.submission.review"] }
        );
        this.workerContext.require();
        this.workerContext.assertPermission("agent.execute");
        this.workerContext.assertPermission("audit.write");
        await this.audit.append("agent.tool.execute", "learning-submissions", LEARNING_SUBMISSIONS_TOOL_ID, "started");
        try {
          const assignment = await this.mongo.db.collection<{
            _id: string; tenantId: string; createdBy: string; courseOfferingId: string
          }>("learning_assignments").findOne(
            { _id: assignmentId, tenantId },
            { projection: { _id: 1, tenantId: 1, createdBy: 1, courseOfferingId: 1 }, maxTimeMS: 5000 }
          );
          if (!assignment || assignment.tenantId !== tenantId || assignment.createdBy !== subjectId) {
            throw new ForbiddenException("Only the authenticated creator of this assignment may review its submissions.");
          }
          const rows = await this.mongo.db.collection<{
            _id: string; assignmentId: string; courseOfferingId: string; responseText: string;
            status: string; attempt: number; feedback?: string; reviewedAt?: Date; createdAt: Date; updatedAt: Date
          }>("learning_submissions").find(
            { tenantId, assignmentId },
            { projection: { _id: 1, assignmentId: 1, courseOfferingId: 1, responseText: 1, status: 1, attempt: 1, feedback: 1, reviewedAt: 1, createdAt: 1, updatedAt: 1 },
              maxTimeMS: 5000, sort: { createdAt: 1, _id: 1 }, limit: 10 }
          ).toArray();
          const clip = (value: unknown, max: number) => typeof value === "string" ? value.slice(0, max) : "";
          const items = rows.map(item => ({
            id: item._id, assignmentId: item.assignmentId, courseOfferingId: item.courseOfferingId,
            responseText: clip(item.responseText, 2000), status: item.status, attempt: item.attempt,
            feedback: item.feedback ? clip(item.feedback, 500) : null,
            reviewedAt: item.reviewedAt instanceof Date ? item.reviewedAt.toISOString() : null,
            createdAt: item.createdAt instanceof Date ? item.createdAt.toISOString() : null,
            updatedAt: item.updatedAt instanceof Date ? item.updatedAt.toISOString() : null
          }));
          await this.audit.append("agent.tool.execute", "learning-submissions", LEARNING_SUBMISSIONS_TOOL_ID, "succeeded");
          return { toolId: LEARNING_SUBMISSIONS_TOOL_ID, assignmentId, items, limit: 10 };
        } catch (error) {
          await this.audit.append("agent.tool.execute", "learning-submissions", LEARNING_SUBMISSIONS_TOOL_ID, "failed");
          throw error;
        }
      });
    }
    if (toolId === LEARNING_ASSIGNMENT_TOOL_ID) {
      if (!rawArguments || typeof rawArguments !== "object" || Array.isArray(rawArguments) ||
          (Object.getPrototypeOf(rawArguments) !== Object.prototype && Object.getPrototypeOf(rawArguments) !== null)) {
        throw new BadRequestException("Tool arguments must be a JSON object.");
      }
      const input = rawArguments as Record<string, unknown>;
      if (Object.keys(input).some(key => key !== "courseOfferingId" && key !== "limit")) {
        throw new BadRequestException("Tool arguments contain unsupported properties.");
      }
      const courseOfferingId = input.courseOfferingId;
      const limit = input.limit === undefined ? 5 : input.limit;
      if (typeof courseOfferingId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(courseOfferingId)) {
        throw new BadRequestException("A valid course offering identifier is required.");
      }
      if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 5) {
        throw new BadRequestException("The learning assignment result limit must be between 1 and 5.");
      }
      const principal = await this.identities.resolve(subjectId, tenantId);
      if (!principal) throw new ForbiddenException("The user's current tenant membership could not be verified.");
      return this.tenantContext.run({ tenantId, subjectId, principal }, async () => {
        this.authorization.assertCurrentAllowed(
          { type: "course-offering", id: courseOfferingId, tenantId, attributes: { status: "active" } },
          "learning.assignment.read",
          { requiredPermissions: ["learning.assignment.read"], conditions: [{ path: "resource.attributes.status", operator: "equals", value: "active" }] }
        );
        this.workerContext.require();
        this.workerContext.assertPermission("agent.execute");
        this.workerContext.assertPermission("audit.write");
        await this.audit.append("agent.tool.execute", "learning-assignment", LEARNING_ASSIGNMENT_TOOL_ID, "started");
        try {
          const offering = await this.mongo.db.collection<{ tenantId: string; resourceType: string; resourceId: string; status: string }>("tenant_resource_registry").findOne(
            { tenantId, resourceType: "course_offering", resourceId: courseOfferingId, status: "active" },
            { projection: { tenantId: 1, resourceType: 1, resourceId: 1, status: 1 }, maxTimeMS: 5000 }
          );
          if (!offering) throw new ForbiddenException("The course offering is not available in the authenticated tenant.");
          const rows = await this.mongo.db.collection("learning_assignments").find(
            { tenantId, courseOfferingId },
            { projection: { _id: 1, tenantId: 1, courseOfferingId: 1, title: 1, instructions: 1, dueAt: 1, status: 1, updatedAt: 1 }, maxTimeMS: 5000 }
          ).sort({ createdAt: -1, _id: 1 }).limit(limit).toArray();
          const items = rows.map(item => ({
            id: String(item._id), courseOfferingId: String(item.courseOfferingId),
            title: String(item.title),
            instructions: typeof item.instructions === "string" ? item.instructions.slice(0, 800) : "",
            dueAt: item.dueAt instanceof Date ? item.dueAt.toISOString() : null,
            status: String(item.status),
            updatedAt: item.updatedAt instanceof Date ? item.updatedAt.toISOString() : null
          }));
          await this.audit.append("agent.tool.execute", "learning-assignment", LEARNING_ASSIGNMENT_TOOL_ID, "succeeded");
          return { toolId: LEARNING_ASSIGNMENT_TOOL_ID, courseOfferingId, items, limit };
        } catch (error) {
          await this.audit.append("agent.tool.execute", "learning-assignment", LEARNING_ASSIGNMENT_TOOL_ID, "failed");
          throw error;
        }
      });
    }
    if (toolId === MY_ASSIGNMENTS_TOOL_ID) {
      if (!rawArguments || typeof rawArguments !== "object" || Array.isArray(rawArguments) ||
          (Object.getPrototypeOf(rawArguments) !== Object.prototype && Object.getPrototypeOf(rawArguments) !== null) ||
          Object.keys(rawArguments as Record<string, unknown>).length !== 0) {
        throw new BadRequestException("The self-assignment tool does not accept input properties.");
      }
      const principal = await this.identities.resolve(subjectId, tenantId);
      if (!principal || !Array.isArray(principal.roles) || !principal.roles.includes("student")) {
        throw new ForbiddenException("An active student tenant membership is required for self-service learning access.");
      }
      return this.tenantContext.run({ tenantId, subjectId, principal }, async () => {
        this.authorization.assertCurrentAllowed(
          { type: "student-learning-assignments", id: subjectId, tenantId },
          "learning.assignment.self.read",
          { requiredPermissions: ["learning.assignment.self.read"] }
        );
        this.workerContext.require();
        this.workerContext.assertPermission("agent.execute");
        this.workerContext.assertPermission("audit.write");
        await this.audit.append("agent.tool.execute", "student-learning", MY_ASSIGNMENTS_TOOL_ID, "started");
        try {
          const links = await this.mongo.db.collection("tenant_student_identity_links").find(
            { tenantId, subjectId, status: "ACTIVE" },
            { projection: { _id: 0, tenantId: 1, subjectId: 1, studentResourceId: 1, linkedAt: 1, linkedBy: 1 }, maxTimeMS: 5000 }
          ).limit(2).toArray();
          if (links.length !== 1 || links[0].tenantId !== tenantId || links[0].subjectId !== subjectId ||
              typeof links[0].studentResourceId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(links[0].studentResourceId) ||
              !(links[0].linkedAt instanceof Date) || !Number.isFinite(links[0].linkedAt.getTime()) ||
              typeof links[0].linkedBy !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(links[0].linkedBy)) {
            throw new ForbiddenException("A single valid active student identity link is required.");
          }
          const student = await this.mongo.db.collection("tenant_resource_registry").findOne(
            { tenantId, resourceType: "student", resourceId: links[0].studentResourceId, status: "active" },
            { projection: { _id: 0, tenantId: 1, resourceId: 1, status: 1 }, maxTimeMS: 5000 }
          );
          if (!student || student.tenantId !== tenantId || student.resourceId !== links[0].studentResourceId || student.status !== "active") {
            throw new ForbiddenException("The linked active student record was not found in this tenant.");
          }
          this.authorization.assertCurrentAllowed(
            { type: "student", id: student.resourceId, tenantId, attributes: { status: student.status } },
            "learning.assignment.self.read",
            { requiredPermissions: ["learning.assignment.self.read"], conditions: [{ path: "resource.attributes.status", operator: "equals", value: "active" }] }
          );
          const enrollments = await this.mongo.db.collection("tenant_resource_registry").find(
            { tenantId, resourceType: "enrollment", studentResourceId: student.resourceId, status: "active" },
            { projection: { _id: 0, parentResourceId: 1 }, maxTimeMS: 5000 }
          ).limit(200).toArray();
          const enrolledOfferingIds = [...new Set(enrollments.map(item => item.parentResourceId).filter((id): id is string => typeof id === "string" && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(id)))];
          if (enrolledOfferingIds.length === 0) {
            await this.audit.append("agent.tool.execute", "student-learning", MY_ASSIGNMENTS_TOOL_ID, "succeeded");
            return { toolId: MY_ASSIGNMENTS_TOOL_ID, items: [], limit: 5 };
          }
          const activeOfferings = await this.mongo.db.collection("tenant_resource_registry").find(
            { tenantId, resourceType: "course_offering", resourceId: { $in: enrolledOfferingIds }, status: "active" },
            { projection: { _id: 0, resourceId: 1 }, maxTimeMS: 5000 }
          ).limit(200).toArray();
          const activeOfferingIds = [...new Set(activeOfferings.map(item => item.resourceId).filter((id): id is string => typeof id === "string" && enrolledOfferingIds.includes(id)))];
          if (activeOfferingIds.length === 0) {
            await this.audit.append("agent.tool.execute", "student-learning", MY_ASSIGNMENTS_TOOL_ID, "succeeded");
            return { toolId: MY_ASSIGNMENTS_TOOL_ID, items: [], limit: 5 };
          }
          const assignments = await this.mongo.db.collection<{
            _id: string; tenantId: string; courseOfferingId: string; title: string;
            instructions: string; dueAt?: Date; status: string; createdAt: Date; updatedAt: Date
          }>("learning_assignments").find(
            { tenantId, courseOfferingId: { $in: activeOfferingIds }, status: { $in: ["published", "closed"] } },
            { projection: { _id: 1, tenantId: 1, courseOfferingId: 1, title: 1, instructions: 1, dueAt: 1, status: 1, createdAt: 1, updatedAt: 1 }, maxTimeMS: 5000 }
          ).sort({ createdAt: -1, _id: 1 }).limit(5).toArray();
          const assignmentIds = assignments.map(item => item._id);
          const submissions = assignmentIds.length ? await this.mongo.db.collection<{
            _id: string; assignmentId: string; responseText: string; status: string;
            attempt: number; feedback?: string; reviewedAt?: Date; updatedAt: Date
          }>("learning_submissions").find(
            { tenantId, studentResourceId: student.resourceId, assignmentId: { $in: assignmentIds } },
            { projection: { _id: 1, assignmentId: 1, responseText: 1, status: 1, attempt: 1, feedback: 1, reviewedAt: 1, updatedAt: 1 }, maxTimeMS: 5000 }
          ).limit(5).toArray() : [];
          const byAssignment = new Map<string, any>(submissions.map(item => [String(item.assignmentId), item] as const));
          const clip = (value: unknown, max: number) => typeof value === "string" ? value.slice(0, max) : "";
          const items = assignments.map(item => {
            const submission = byAssignment.get(item._id);
            return {
              id: String(item._id), courseOfferingId: String(item.courseOfferingId),
              title: clip(item.title, 160), instructions: clip(item.instructions, 800),
              dueAt: item.dueAt instanceof Date ? item.dueAt.toISOString() : null,
              status: String(item.status),
              createdAt: item.createdAt instanceof Date ? item.createdAt.toISOString() : null,
              updatedAt: item.updatedAt instanceof Date ? item.updatedAt.toISOString() : null,
              submission: submission ? {
                id: String(submission._id), responseText: clip(submission.responseText, 1200),
                status: String(submission.status), attempt: Number(submission.attempt),
                feedback: submission.feedback === undefined ? null : clip(submission.feedback, 400),
                reviewedAt: submission.reviewedAt instanceof Date ? submission.reviewedAt.toISOString() : null,
                updatedAt: submission.updatedAt instanceof Date ? submission.updatedAt.toISOString() : null
              } : null
            };
          });
          await this.audit.append("agent.tool.execute", "student-learning", MY_ASSIGNMENTS_TOOL_ID, "succeeded");
          return { toolId: MY_ASSIGNMENTS_TOOL_ID, items, limit: 5 };
        } catch (error) {
          await this.audit.append("agent.tool.execute", "student-learning", MY_ASSIGNMENTS_TOOL_ID, "failed");
          throw error;
        }
      });
    }
    if (toolId === MY_ENROLLMENTS_TOOL_ID) {
      if (!rawArguments || typeof rawArguments !== "object" || Array.isArray(rawArguments) ||
          (Object.getPrototypeOf(rawArguments) !== Object.prototype && Object.getPrototypeOf(rawArguments) !== null) ||
          Object.keys(rawArguments as Record<string, unknown>).length !== 0) {
        throw new BadRequestException("The self-enrolment tool does not accept input properties.");
      }
      const principal = await this.identities.resolve(subjectId, tenantId);
      if (!principal || !Array.isArray(principal.roles) || !principal.roles.includes("student")) {
        throw new ForbiddenException("An active student tenant membership is required for self-service enrolment.");
      }
      return this.tenantContext.run({ tenantId, subjectId, principal }, async () => {
        this.authorization.assertCurrentAllowed(
          { type: "student-enrollment-list", id: subjectId, tenantId },
          "academic.enrollment.self.read",
          { requiredPermissions: ["academic.enrollment.self.read"] }
        );
        this.workerContext.require();
        this.workerContext.assertPermission("agent.execute");
        this.workerContext.assertPermission("audit.write");
        await this.audit.append("agent.tool.execute", "student-enrollment", MY_ENROLLMENTS_TOOL_ID, "started");
        try {
          const links = await this.mongo.db.collection("tenant_student_identity_links").find(
            { tenantId, subjectId, status: "ACTIVE" },
            { projection: { _id: 0, tenantId: 1, subjectId: 1, studentResourceId: 1, linkedAt: 1, linkedBy: 1 }, maxTimeMS: 5000 }
          ).limit(2).toArray();
          if (links.length !== 1 || links[0].tenantId !== tenantId || links[0].subjectId !== subjectId ||
              typeof links[0].studentResourceId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(links[0].studentResourceId) ||
              !(links[0].linkedAt instanceof Date) || !Number.isFinite(links[0].linkedAt.getTime()) ||
              typeof links[0].linkedBy !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(links[0].linkedBy)) {
            throw new ForbiddenException("A single valid active student identity link is required.");
          }
          const student = await this.mongo.db.collection("tenant_resource_registry").findOne(
            { tenantId, resourceType: "student", resourceId: links[0].studentResourceId, status: "active" },
            { projection: { _id: 0, tenantId: 1, resourceId: 1, status: 1 }, maxTimeMS: 5000 }
          );
          if (!student) throw new ForbiddenException("The linked active student record was not found in this tenant.");
          this.authorization.assertCurrentAllowed(
            { type: "student", id: student.resourceId, tenantId, attributes: { status: student.status } },
            "academic.enrollment.self.read",
            { requiredPermissions: ["academic.enrollment.self.read"], conditions: [{ path: "resource.attributes.status", operator: "equals", value: "active" }] }
          );
          const rows = await this.mongo.db.collection("tenant_resource_registry").find(
            { tenantId, resourceType: "enrollment", studentResourceId: student.resourceId },
            { projection: { _id: 0, tenantId: 1, resourceId: 1, displayName: 1, parentResourceType: 1, parentResourceId: 1, status: 1, createdAt: 1, updatedAt: 1 }, maxTimeMS: 5000 }
          ).sort({ createdAt: -1, resourceId: 1 }).limit(100).toArray();
          const items = rows.map(item => ({
            resourceId: String(item.resourceId), displayName: String(item.displayName),
            parentResourceType: item.parentResourceType === undefined ? undefined : String(item.parentResourceType),
            parentResourceId: item.parentResourceId === undefined ? undefined : String(item.parentResourceId),
            status: String(item.status),
            createdAt: item.createdAt instanceof Date ? item.createdAt.toISOString() : null,
            updatedAt: item.updatedAt instanceof Date ? item.updatedAt.toISOString() : null
          }));
          await this.audit.append("agent.tool.execute", "student-enrollment", MY_ENROLLMENTS_TOOL_ID, "succeeded");
          return { toolId: MY_ENROLLMENTS_TOOL_ID, items, limit: 100 };
        } catch (error) {
          await this.audit.append("agent.tool.execute", "student-enrollment", MY_ENROLLMENTS_TOOL_ID, "failed");
          throw error;
        }
      });
    }
    if (toolId === PROGRAMMES_TOOL_ID) {
      if (!rawArguments || typeof rawArguments !== "object" || Array.isArray(rawArguments) ||
          (Object.getPrototypeOf(rawArguments) !== Object.prototype && Object.getPrototypeOf(rawArguments) !== null)) throw new BadRequestException("Tool arguments must be a JSON object.");
      const input = rawArguments as Record<string, unknown>;
      if (Object.keys(input).some(key => key !== "limit")) throw new BadRequestException("Tool arguments contain unsupported properties.");
      const limit = input.limit === undefined ? 50 : input.limit;
      if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 100) throw new BadRequestException("The academic programme result limit must be between 1 and 100.");
      const principal = await this.identities.resolve(subjectId, tenantId);
      if (!principal) throw new ForbiddenException("The user's current tenant membership could not be verified.");
      return this.tenantContext.run({ tenantId, subjectId, principal }, async () => {
        this.authorization.assertCurrentAllowed({ type: "institutional-resource-registry", tenantId }, "academic.resource.read", { requiredPermissions: ["academic.resource.read"] });
        this.workerContext.require();
        this.workerContext.assertPermission("agent.execute");
        this.workerContext.assertPermission("audit.write");
        await this.audit.append("agent.tool.execute", "academic-programme", PROGRAMMES_TOOL_ID, "started");
        try {
          const rows = await this.mongo.db.collection("tenant_resource_registry").find(
            { tenantId, resourceType: "academic_program", status: "active" },
            { projection: { _id: 0, tenantId: 1, resourceId: 1, displayName: 1, status: 1, updatedAt: 1 }, maxTimeMS: 5000 }
          ).sort({ displayName: 1, resourceId: 1 }).limit(limit).toArray();
          const items = rows.map(programme => {
            if (programme.tenantId !== tenantId || typeof programme.resourceId !== "string" ||
                !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(programme.resourceId) ||
                typeof programme.displayName !== "string" || programme.displayName.length < 1 ||
                programme.displayName.length > 200 || programme.status !== "active" ||
                !(programme.updatedAt instanceof Date) || !Number.isFinite(programme.updatedAt.getTime())) {
              throw new ForbiddenException("An academic programme record is invalid or outside the verified tenant.");
            }
            return { id: programme.resourceId, name: programme.displayName, status: programme.status, updatedAt: programme.updatedAt.toISOString() };
          });
          await this.audit.append("agent.tool.execute", "academic-programme", PROGRAMMES_TOOL_ID, "succeeded");
          return { toolId: PROGRAMMES_TOOL_ID, items, limit };
        } catch (error) {
          await this.audit.append("agent.tool.execute", "academic-programme", PROGRAMMES_TOOL_ID, "failed");
          throw error;
        }
      });
    }
    if (toolId === CURRICULUM_TOOL_ID) {
      if (!rawArguments || typeof rawArguments !== "object" || Array.isArray(rawArguments) ||
          (Object.getPrototypeOf(rawArguments) !== Object.prototype && Object.getPrototypeOf(rawArguments) !== null)) {
        throw new BadRequestException("Tool arguments must be a JSON object.");
      }
      const input = rawArguments as Record<string, unknown>;
      if (Object.keys(input).some(key => key !== "programId" && key !== "limit")) {
        throw new BadRequestException("Tool arguments contain unsupported properties.");
      }
      const programId = input.programId;
      const limit = input.limit === undefined ? 20 : input.limit;
      if (typeof programId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(programId)) {
        throw new BadRequestException("A valid academic programme identifier is required.");
      }
      if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 50) {
        throw new BadRequestException("The academic curriculum result limit must be between 1 and 50.");
      }
      const principal = await this.identities.resolve(subjectId, tenantId);
      if (!principal) throw new ForbiddenException("The user's current tenant membership could not be verified.");
      return this.tenantContext.run({ tenantId, subjectId, principal }, async () => {
        this.authorization.assertCurrentAllowed(
          { type: "academic-program-curriculum", id: programId, tenantId },
          "academic.curriculum.read",
          { requiredPermissions: ["academic.curriculum.read"] }
        );
        this.workerContext.require();
        this.workerContext.assertPermission("agent.execute");
        this.workerContext.assertPermission("audit.write");
        await this.audit.append("agent.tool.execute", "academic-curriculum", CURRICULUM_TOOL_ID, "started");
        try {
          const program = await this.mongo.db.collection("tenant_resource_registry").findOne(
            { tenantId, resourceType: "academic_program", resourceId: programId, status: "active" },
            { projection: { _id: 0, tenantId: 1, resourceId: 1, status: 1 }, maxTimeMS: 5000 }
          );
          if (!program || program.tenantId !== tenantId || program.resourceId !== programId || program.status !== "active") {
            throw new NotFoundException("The active academic programme was not found in this tenant.");
          }
          const rows = await this.mongo.db.collection("academic_curricula").find(
            { tenantId, programId },
            { projection: {
              _id: 1, tenantId: 1, programId: 1, version: 1, title: 1, description: 1,
              effectiveFrom: 1, effectiveTo: 1, requirements: 1, status: 1,
              createdAt: 1, updatedAt: 1, publishedAt: 1, retiredAt: 1
            }, maxTimeMS: 5000 }
          ).sort({ version: -1, _id: 1 }).limit(limit).toArray();
          const items = rows.map(item => {
            if (item.tenantId !== tenantId || item.programId !== programId ||
                typeof item._id !== "string" || typeof item.version !== "number" ||
                !Number.isInteger(item.version) || item.version < 1 ||
                typeof item.title !== "string" || item.title.length < 2 || item.title.length > 160 ||
                typeof item.effectiveFrom !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(item.effectiveFrom) ||
                (item.effectiveTo !== undefined && item.effectiveTo !== null &&
                  (typeof item.effectiveTo !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(item.effectiveTo))) ||
                !["draft", "published", "retired"].includes(String(item.status)) ||
                !Array.isArray(item.requirements) || item.requirements.length > 500 ||
                !(item.createdAt instanceof Date) || !Number.isFinite(item.createdAt.getTime()) ||
                !(item.updatedAt instanceof Date) || !Number.isFinite(item.updatedAt.getTime())) {
              throw new ForbiddenException("A curriculum record is invalid or outside the verified tenant.");
            }
            return {
              id: item._id, programId: item.programId, version: item.version, title: item.title,
              ...(typeof item.description === "string" ? { description: item.description } : {}),
              effectiveFrom: item.effectiveFrom,
              effectiveTo: typeof item.effectiveTo === "string" || item.effectiveTo === null ? item.effectiveTo : undefined,
              requirementCount: item.requirements.length, status: item.status,
              createdAt: item.createdAt.toISOString(), updatedAt: item.updatedAt.toISOString(),
              ...(item.publishedAt instanceof Date && Number.isFinite(item.publishedAt.getTime())
                ? { publishedAt: item.publishedAt.toISOString() } : {}),
              ...(item.retiredAt instanceof Date && Number.isFinite(item.retiredAt.getTime())
                ? { retiredAt: item.retiredAt.toISOString() } : {})
            };
          });
          await this.audit.append("agent.tool.execute", "academic-curriculum", CURRICULUM_TOOL_ID, "succeeded");
          return { toolId: CURRICULUM_TOOL_ID, programId, items, limit };
        } catch (error) {
          await this.audit.append("agent.tool.execute", "academic-curriculum", CURRICULUM_TOOL_ID, "failed");
          throw error;
        }
      });
    }
    if (toolId === ADMISSIONS_INTAKE_TOOL_ID) {
      if (!rawArguments || typeof rawArguments !== "object" || Array.isArray(rawArguments) ||
          (Object.getPrototypeOf(rawArguments) !== Object.prototype && Object.getPrototypeOf(rawArguments) !== null)) {
        throw new BadRequestException("Tool arguments must be a JSON object.");
      }
      const input = rawArguments as Record<string, unknown>;
      if (Object.keys(input).some(key => !["programId", "status", "limit"].includes(key))) {
        throw new BadRequestException("Tool arguments contain unsupported properties.");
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
      const principal = await this.identities.resolve(subjectId, tenantId);
      if (!principal) throw new ForbiddenException("The user's current tenant membership could not be verified.");
      return this.tenantContext.run({ tenantId, subjectId, principal }, async () => {
        this.authorization.assertCurrentAllowed(
          { type: "admissions-intake-list", id: tenantId, tenantId },
          "admissions.intake.read",
          { requiredPermissions: ["admissions.intake.read"] }
        );
        this.workerContext.require();
        this.workerContext.assertPermission("agent.execute");
        this.workerContext.assertPermission("audit.write");
        await this.audit.append("agent.tool.execute", "admissions-intake", ADMISSIONS_INTAKE_TOOL_ID, "started");
        try {
          const filter: { tenantId: string; programId?: string; status?: string } = { tenantId };
          if (programId !== undefined) filter.programId = programId;
          if (status !== undefined) filter.status = status;
          const rows = await this.mongo.db.collection("admissions_intakes").find(filter, {
            projection: { _id: 1, tenantId: 1, programId: 1, code: 1, name: 1, opensAt: 1, closesAt: 1,
              minimumQualificationScore: 1, acceptedQualificationCodes: 1, status: 1, createdAt: 1, updatedAt: 1 },
            maxTimeMS: 5000
          }).sort({ opensAt: -1, _id: 1 }).limit(limit).toArray();
          const items = rows.map(item => ({
            id: String(item._id), programId: String(item.programId), code: String(item.code), name: String(item.name),
            opensAt: item.opensAt instanceof Date ? item.opensAt.toISOString() : null,
            closesAt: item.closesAt instanceof Date ? item.closesAt.toISOString() : null,
            minimumQualificationScore: Number(item.minimumQualificationScore),
            acceptedQualificationCodes: Array.isArray(item.acceptedQualificationCodes) ? item.acceptedQualificationCodes.slice(0, 50).map(String) : [],
            status: String(item.status), updatedAt: item.updatedAt instanceof Date ? item.updatedAt.toISOString() : null
          }));
          await this.audit.append("agent.tool.execute", "admissions-intake", ADMISSIONS_INTAKE_TOOL_ID, "succeeded");
          return { toolId: ADMISSIONS_INTAKE_TOOL_ID, items, limit };
        } catch (error) {
          await this.audit.append("agent.tool.execute", "admissions-intake", ADMISSIONS_INTAKE_TOOL_ID, "failed");
          throw error;
        }
      });
    }
    if (toolId === ASSESSMENT_TOOL_ID) {
      if (!rawArguments || typeof rawArguments !== "object" || Array.isArray(rawArguments) ||
          (Object.getPrototypeOf(rawArguments) !== Object.prototype && Object.getPrototypeOf(rawArguments) !== null)) {
        throw new BadRequestException("Tool arguments must be a JSON object.");
      }
      const input = rawArguments as Record<string, unknown>;
      if (Object.keys(input).some(key => key !== "courseOfferingId" && key !== "limit")) {
        throw new BadRequestException("Tool arguments contain unsupported properties.");
      }
      const courseOfferingId = input.courseOfferingId;
      const limit = input.limit === undefined ? 25 : input.limit;
      if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 25) {
        throw new BadRequestException("The gradebook assessment result limit must be between 1 and 25.");
      }
      if (typeof courseOfferingId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(courseOfferingId)) {
        throw new BadRequestException("A valid course offering identifier is required.");
      }
      const principal = await this.identities.resolve(subjectId, tenantId);
      if (!principal) throw new ForbiddenException("The user's current tenant membership could not be verified.");
      return this.tenantContext.run({ tenantId, subjectId, principal }, async () => {
        this.authorization.assertCurrentAllowed(
          { type: "course-offering", id: courseOfferingId, tenantId, attributes: { status: "active" } },
          "academic.gradebook.assessment.list",
          { requiredPermissions: ["academic.gradebook.read"], conditions: [{ path: "resource.attributes.status", operator: "equals", value: "active" }] }
        );
        this.workerContext.require();
        this.workerContext.assertPermission("agent.execute");
        this.workerContext.assertPermission("audit.write");
        await this.audit.append("agent.tool.execute", "gradebook-assessment", ASSESSMENT_TOOL_ID, "started");
        try {
          const offering = await this.mongo.db.collection<{ _id: string; tenantId: string; status: string }>("academic_course_offerings").findOne(
            { _id: courseOfferingId, tenantId, status: "active" },
            { projection: { _id: 1, tenantId: 1 }, maxTimeMS: 5000 }
          );
          if (!offering) throw new ForbiddenException("The course offering is not available in the authenticated tenant.");
          const rows = await this.mongo.db.collection("academic_grade_assessments").find(
            { tenantId, courseOfferingId },
            { projection: { _id: 1, tenantId: 1, courseOfferingId: 1, name: 1, maxScore: 1, weightPercentage: 1, dueAt: 1, status: 1, createdAt: 1, updatedAt: 1 }, maxTimeMS: 5000 }
          ).sort({ createdAt: -1, _id: 1 }).limit(limit).toArray();
          const items = rows.map(item => ({
            assessmentId: String(item._id), name: String(item.name),
            maxScore: Number(item.maxScore), weightPercentage: Number(item.weightPercentage), status: String(item.status),
            ...(item.dueAt instanceof Date ? { dueAt: item.dueAt.toISOString() } : {}),
            createdAt: item.createdAt instanceof Date ? item.createdAt.toISOString() : null,
            updatedAt: item.updatedAt instanceof Date ? item.updatedAt.toISOString() : null
          }));
          await this.audit.append("agent.tool.execute", "gradebook-assessment", ASSESSMENT_TOOL_ID, "succeeded");
          return { toolId: ASSESSMENT_TOOL_ID, courseOfferingId, items, limit };
        } catch (error) {
          await this.audit.append("agent.tool.execute", "gradebook-assessment", ASSESSMENT_TOOL_ID, "failed");
          throw error;
        }
      });
    }
    if (toolId === ORGANIZATION_TOOL_ID) {
      if (!rawArguments || typeof rawArguments !== "object" || Array.isArray(rawArguments) ||
          (Object.getPrototypeOf(rawArguments) !== Object.prototype && Object.getPrototypeOf(rawArguments) !== null)) {
        throw new BadRequestException("Tool arguments must be a JSON object.");
      }
      const input = rawArguments as Record<string, unknown>;
      if (Object.keys(input).some(key => !["parentId", "status", "limit"].includes(key))) {
        throw new BadRequestException("Tool arguments contain unsupported properties.");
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
      const principal = await this.identities.resolve(subjectId, tenantId);
      if (!principal) throw new ForbiddenException("The user's current tenant membership could not be verified.");
      return this.tenantContext.run({ tenantId, subjectId, principal }, async () => {
        this.authorization.assertCurrentAllowed(
          { type: "academic-organization", tenantId }, "academic.organization.list",
          { requiredPermissions: ["academic.organization.read"] }
        );
        this.workerContext.require();
        this.workerContext.assertPermission("agent.execute");
        this.workerContext.assertPermission("audit.write");
        await this.audit.append("agent.tool.execute", "academic-organization", ORGANIZATION_TOOL_ID, "started");
        try {
          const filter: Record<string, unknown> = { tenantId, parentId: parentId ?? null, status };
          const rows = await this.mongo.db.collection("academic_organizations").find(filter, {
            projection: { _id: 1, tenantId: 1, code: 1, name: 1, type: 1, parentId: 1, ancestorIds: 1, depth: 1, status: 1, updatedAt: 1 },
            maxTimeMS: 5000
          }).sort({ type: 1, name: 1, _id: 1 }).limit(limit).toArray();
          const items = rows.map(organization => ({
            id: String(organization._id), code: String(organization.code), name: String(organization.name),
            type: String(organization.type), parentId: typeof organization.parentId === "string" ? organization.parentId : null,
            ancestorIds: Array.isArray(organization.ancestorIds) ? organization.ancestorIds.slice(0, 4).map(String) : [],
            depth: Number(organization.depth), status: String(organization.status),
            updatedAt: organization.updatedAt instanceof Date ? organization.updatedAt.toISOString() : null
          }));
          await this.audit.append("agent.tool.execute", "academic-organization", ORGANIZATION_TOOL_ID, "succeeded");
          return { toolId: ORGANIZATION_TOOL_ID, items, limit };
        } catch (error) {
          await this.audit.append("agent.tool.execute", "academic-organization", ORGANIZATION_TOOL_ID, "failed");
          throw error;
        }
      });
    }
    if (toolId === CALENDAR_TOOL_ID) {
      if (!rawArguments || typeof rawArguments !== "object" || Array.isArray(rawArguments) ||
          (Object.getPrototypeOf(rawArguments) !== Object.prototype && Object.getPrototypeOf(rawArguments) !== null)) {
        throw new BadRequestException("Tool arguments must be a JSON object.");
      }
      const input = rawArguments as Record<string, unknown>;
      if (Object.keys(input).some(key => key !== "limit")) {
        throw new BadRequestException("Tool arguments contain unsupported properties.");
      }
      const limit = input.limit === undefined ? 25 : input.limit;
      if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 100) {
        throw new BadRequestException("The academic calendar result limit must be between 1 and 100.");
      }
      const principal = await this.identities.resolve(subjectId, tenantId);
      if (!principal) throw new ForbiddenException("The user's current tenant membership could not be verified.");
      return this.tenantContext.run({ tenantId, subjectId, principal }, async () => {
        this.authorization.assertCurrentAllowed(
          { type: "academic-calendar", tenantId },
          "academic.calendar.list",
          { requiredPermissions: ["academic.calendar.read"] }
        );
        this.workerContext.require();
        this.workerContext.assertPermission("agent.execute");
        this.workerContext.assertPermission("audit.write");
        await this.audit.append("agent.tool.execute", "academic-calendar", CALENDAR_TOOL_ID, "started");
        try {
          const rows = await this.mongo.db.collection("academic_calendars").find({ tenantId }, {
            projection: {
              _id: 1, tenantId: 1, academicYearCode: 1, name: 1, timezone: 1,
              startDate: 1, endDate: 1, status: 1, terms: 1
            },
            maxTimeMS: 5000
          }).sort({ startDate: -1, _id: 1 }).limit(limit).toArray();
          const items = rows.map(calendar => ({
            id: String(calendar._id),
            academicYearCode: String(calendar.academicYearCode),
            name: String(calendar.name),
            timezone: String(calendar.timezone),
            startDate: calendar.startDate instanceof Date ? calendar.startDate.toISOString() : null,
            endDate: calendar.endDate instanceof Date ? calendar.endDate.toISOString() : null,
            status: String(calendar.status),
            terms: Array.isArray(calendar.terms) ? calendar.terms.slice(0, 12).map((term: Record<string, unknown>) => ({
              code: String(term.code),
              name: String(term.name),
              startDate: term.startDate instanceof Date ? term.startDate.toISOString() : null,
              endDate: term.endDate instanceof Date ? term.endDate.toISOString() : null,
              status: String(term.status)
            })) : []
          }));
          await this.audit.append("agent.tool.execute", "academic-calendar", CALENDAR_TOOL_ID, "succeeded");
          return { toolId: CALENDAR_TOOL_ID, items, limit };
        } catch (error) {
          await this.audit.append("agent.tool.execute", "academic-calendar", CALENDAR_TOOL_ID, "failed");
          throw error;
        }
      });
    }
    if (toolId === OFFERING_TOOL_ID) {
      if (!rawArguments || typeof rawArguments !== "object" || Array.isArray(rawArguments) ||
          (Object.getPrototypeOf(rawArguments) !== Object.prototype && Object.getPrototypeOf(rawArguments) !== null)) {
        throw new BadRequestException("Tool arguments must be a JSON object.");
      }
      const input = rawArguments as Record<string, unknown>;
      if (Object.keys(input).some(key => key !== "status" && key !== "limit")) {
        throw new BadRequestException("Tool arguments contain unsupported properties.");
      }
      const status = input.status === undefined ? "all" : input.status;
      const limit = input.limit === undefined ? 50 : input.limit;
      if (typeof status !== "string" || (status !== "all" && !OFFERING_STATUSES.includes(status as typeof OFFERING_STATUSES[number]))) {
        throw new BadRequestException("The course offering status filter is invalid.");
      }
      if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 100) {
        throw new BadRequestException("The course offering result limit must be between 1 and 100.");
      }
      const principal = await this.identities.resolve(subjectId, tenantId);
      if (!principal) throw new ForbiddenException("The user's current tenant membership could not be verified.");
      return this.tenantContext.run({ tenantId, subjectId, principal }, async () => {
        this.authorization.assertCurrentAllowed(
          { type: "course-offering", tenantId }, "academic.course-offering.read",
          { requiredPermissions: ["academic.course-offering.read"] }
        );
        this.workerContext.require();
        this.workerContext.assertPermission("agent.execute");
        this.workerContext.assertPermission("audit.write");
        await this.audit.append("agent.tool.execute", "course-offering", OFFERING_TOOL_ID, "started");
        try {
          const filter: Record<string, unknown> = { tenantId };
          if (status !== "all") filter.status = status;
          const rows = await this.mongo.db.collection("academic_course_offerings").find(filter, {
            projection: { _id: 1, tenantId: 1, code: 1, title: 1, courseId: 1, academicTermId: 1,
              organizationId: 1, status: 1, maxEnrollment: 1, updatedAt: 1 },
            maxTimeMS: 5000
          }).sort({ updatedAt: -1, _id: 1 }).limit(limit).toArray();
          const items = rows.map(offering => ({
            id: String(offering._id), code: String(offering.code), title: String(offering.title),
            courseId: String(offering.courseId), academicTermId: String(offering.academicTermId),
            organizationId: String(offering.organizationId), status: String(offering.status),
            ...(offering.maxEnrollment !== undefined ? { maxEnrollment: offering.maxEnrollment } : {}),
            updatedAt: offering.updatedAt instanceof Date ? offering.updatedAt.toISOString() : null
          }));
          await this.audit.append("agent.tool.execute", "course-offering", OFFERING_TOOL_ID, "succeeded");
          return { toolId: OFFERING_TOOL_ID, items, limit };
        } catch (error) {
          await this.audit.append("agent.tool.execute", "course-offering", OFFERING_TOOL_ID, "failed");
          throw error;
        }
      });
    }
    if (toolId !== TOOL_ID) throw new BadRequestException("The requested agent tool is not registered.");
    const { status, limit } = parseInput(rawArguments);
    const principal = await this.identities.resolve(subjectId, tenantId);
    if (!principal) throw new ForbiddenException("The user's current tenant membership could not be verified.");
    return this.tenantContext.run({ tenantId, subjectId, principal }, async () => {
      this.authorization.assertCurrentAllowed(
        { type: "academic-course", tenantId },
        "academic.course.read",
        { requiredPermissions: ["academic.course.read"] }
      );
      this.workerContext.require();
      this.workerContext.assertPermission("agent.execute");
      this.workerContext.assertPermission("audit.write");
      await this.audit.append("agent.tool.execute", "academic-course", TOOL_ID, "started");
      try {
        const filter: Record<string, unknown> = { tenantId };
        if (status !== "all") filter.status = status;
        const rows = await this.mongo.db.collection("academic_courses").find(filter, {
          projection: {
            _id: 1, tenantId: 1, code: 1, title: 1, credits: 1,
            status: 1, departmentId: 1, updatedAt: 1
          },
          maxTimeMS: 5000
        }).sort({ title: 1, _id: 1 }).limit(limit).toArray();
        const items = rows.map(course => ({
          id: String(course._id),
          code: String(course.code),
          title: String(course.title),
          credits: Number(course.credits),
          status: String(course.status),
          ...(typeof course.departmentId === "string" ? { departmentId: course.departmentId } : {}),
          updatedAt: course.updatedAt instanceof Date ? course.updatedAt.toISOString() : null
        }));
        await this.audit.append("agent.tool.execute", "academic-course", TOOL_ID, "succeeded");
        return { toolId: TOOL_ID, items, limit };
      } catch (error) {
        await this.audit.append("agent.tool.execute", "academic-course", TOOL_ID, "failed");
        throw error;
      }
    });
  }
}
