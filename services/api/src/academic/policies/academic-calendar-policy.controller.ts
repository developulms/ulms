import { BadRequestException, Body, Controller, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../../authorization/require-access.decorator";
import { AcademicCalendarPolicyService } from "./academic-calendar-policy.service";

@ApiTags("academic-calendar-policies")
@Controller("academic/calendar-policies")
export class AcademicCalendarPolicyController {
  constructor(private readonly policies: AcademicCalendarPolicyService) {}

  @Post()
  @RequireAccess({ permissions: ["academic.calendar.policy.create"] })
  @ApiOperation({ summary: "Create a versioned draft institutional academic calendar policy" })
  createDraft(@Body() input: unknown) {
    return this.policies.createDraft(input);
  }

  @Patch(":policyId")
  @RequireAccess({ permissions: ["academic.calendar.policy.update"] })
  @ApiOperation({ summary: "Update a draft policy using optimistic concurrency" })
  updateDraft(
    @Param("policyId") policyId: string,
    @Body("policy") policy: unknown,
    @Body("expectedUpdatedAt") expectedUpdatedAt: string
  ) {
    return this.policies.updateDraft(policyId, policy, expectedUpdatedAt);
  }

  @Post(":policyId/publish")
  @RequireAccess({ permissions: ["academic.calendar.policy.publish"] })
  @ApiOperation({ summary: "Publish a draft policy after serialized effective-date overlap validation" })
  publish(@Param("policyId") policyId: string) {
    return this.policies.publish(policyId);
  }

  @Post(":policyId/retire")
  @RequireAccess({ permissions: ["academic.calendar.policy.retire"] })
  @ApiOperation({ summary: "Retire a published institutional academic calendar policy with a reason and optimistic concurrency" })
  retire(
    @Param("policyId") policyId: string,
    @Body() input: unknown
  ) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw new BadRequestException("A retirement reason and expectedUpdatedAt token are required.");
    }
    const body = input as Record<string, unknown>;
    return this.policies.retire(
      policyId,
      body.reason as string,
      body.expectedUpdatedAt as string
    );
  }

  @Get()
  @RequireAccess({ permissions: ["academic.calendar.policy.read"] })
  @ApiOperation({ summary: "List tenant academic calendar policy versions" })
  list(@Query("policyCode") policyCode?: string, @Query("status") status?: "draft" | "published" | "retired", @Query("limit") limit?: string) {
    return this.policies.list(policyCode, status, limit === undefined ? 25 : Number(limit));
  }

  @Get(":policyId/audit")
  @RequireAccess({ permissions: ["academic.calendar.policy.audit.read"] })
  @ApiOperation({ summary: "List tenant-scoped academic calendar policy audit history" })
  listAuditHistory(
    @Param("policyId") policyId: string,
    @Query("limit") limit?: string,
    @Query("before") before?: string,
    @Query("beforeId") beforeId?: string
  ) {
    return this.policies.listAuditHistory(
      policyId,
      limit === undefined ? 25 : Number(limit),
      before,
      beforeId
    );
  }

  @Get(":policyId")
  @RequireAccess({ permissions: ["academic.calendar.policy.read"] })
  @ApiOperation({ summary: "Get a tenant academic calendar policy version" })
  getById(@Param("policyId") policyId: string) {
    return this.policies.getById(policyId);
  }
}
