import { BadRequestException, Injectable } from "@nestjs/common";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { CourseOfferingService } from "../academic/course-offering.service";

const TOOL_ID = "academic.courses.list";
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
  const keys = Reflect.ownKeys(value);
  if (keys.length > 32 || keys.some(key => typeof key !== "string")) {
    throw new BadRequestException("Tool input contains unsupported properties.");
  }
  for (const key of keys as string[]) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !descriptor.enumerable ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
      throw new BadRequestException("Tool input must contain enumerable JSON data values.");
    }
  }
  return value as Record<string, unknown>;
}

@Injectable()
export class AgentToolRegistryService {
  constructor(
    private readonly courses: CourseOfferingService,
    private readonly tenantContext: TenantContextService,
    private readonly mongo: MongoService,
    private readonly outbox: OutboxWriter
  ) {}

  listTools() {
    return [{
      id: TOOL_ID,
      title: "List academic courses",
      description: "Read academic courses in the authenticated institution. Requires academic.course.read.",
      sideEffect: false,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          status: { type: "string", enum: ["all", ...COURSE_STATUSES], default: "all" },
          limit: { type: "integer", minimum: 1, maximum: 100, default: 50 }
        }
      }
    }];
  }

  async execute(toolId: string, rawInput: unknown) {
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
