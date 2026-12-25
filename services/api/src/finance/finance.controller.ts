import { Body, Controller, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { FeeScheduleInput, FeeScheduleLifecycleInput, RetireFeeScheduleInput, UpdateFeeScheduleInput } from "./finance.types";
import { FinanceService } from "./finance.service";

@ApiTags("finance-fee-schedules")
@Controller("finance/fee-schedules")
export class FinanceController {
  constructor(private readonly finance: FinanceService) {}

  @Get()
  @RequireAccess({ permissions: ["finance.fee-schedule.read"] })
  @ApiOperation({ summary: "List tenant fee schedules with bounded status filtering" })
  list(@Query("status") status?: string, @Query("limit") limit?: string) {
    return this.finance.list({ status, limit });
  }

  @Post()
  @RequireAccess({ permissions: ["finance.fee-schedule.manage"] })
  @ApiOperation({ summary: "Create a version-one draft fee schedule" })
  create(@Body() input: FeeScheduleInput) {
    return this.finance.create(input);
  }

  @Patch(":scheduleId")
  @RequireAccess({ permissions: ["finance.fee-schedule.manage"] })
  @ApiOperation({ summary: "Create an immutable new version of a draft fee schedule" })
  update(@Param("scheduleId") scheduleId: string, @Body() input: UpdateFeeScheduleInput) {
    return this.finance.update(scheduleId, input);
  }

  @Get(":scheduleId/versions")
  @RequireAccess({ permissions: ["finance.fee-schedule.read"] })
  @ApiOperation({ summary: "Read immutable fee schedule version history" })
  versions(@Param("scheduleId") scheduleId: string) {
    return this.finance.listVersions(scheduleId);
  }

  @Get(":scheduleId/audit")
  @RequireAccess({ permissions: ["finance.fee-schedule.read"] })
  @ApiOperation({ summary: "Read append-only fee schedule audit history" })
  audit(@Param("scheduleId") scheduleId: string) {
    return this.finance.listAudit(scheduleId);
  }

  @Post(":scheduleId/publish")
  @RequireAccess({ permissions: ["finance.fee-schedule.publish"] })
  @ApiOperation({ summary: "Publish a validated, non-overlapping fee schedule version" })
  publish(@Param("scheduleId") scheduleId: string, @Body() input: FeeScheduleLifecycleInput) {
    return this.finance.publish(scheduleId, input);
  }

  @Post(":scheduleId/retire")
  @RequireAccess({ permissions: ["finance.fee-schedule.retire"] })
  @ApiOperation({ summary: "Retire a published fee schedule and release its term dependency" })
  retire(@Param("scheduleId") scheduleId: string, @Body() input: RetireFeeScheduleInput) {
    return this.finance.retire(scheduleId, input);
  }
}
