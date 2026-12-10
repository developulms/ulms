import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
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

  @Post(":policyId/publish")
  @RequireAccess({ permissions: ["academic.calendar.policy.publish"] })
  @ApiOperation({ summary: "Publish a draft policy after serialized effective-date overlap validation" })
  publish(@Param("policyId") policyId: string) {
    return this.policies.publish(policyId);
  }

  @Get()
  @RequireAccess({ permissions: ["academic.calendar.policy.read"] })
  @ApiOperation({ summary: "List tenant academic calendar policy versions" })
  list(@Query("policyCode") policyCode?: string, @Query("status") status?: "draft" | "published" | "retired", @Query("limit") limit?: string) {
    return this.policies.list(policyCode, status, limit === undefined ? 25 : Number(limit));
  }

  @Get(":policyId")
  @RequireAccess({ permissions: ["academic.calendar.policy.read"] })
  @ApiOperation({ summary: "Get a tenant academic calendar policy version" })
  getById(@Param("policyId") policyId: string) {
    return this.policies.getById(policyId);
  }
}
