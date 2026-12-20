import { Controller, Get, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { AnalyticsService } from "./analytics.service";

@ApiTags("institutional-analytics")
@Controller("analytics/reports")
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get("operational-summary")
  @RequireAccess({ permissions: ["analytics.report.read"] })
  @ApiOperation({ summary: "Read a tenant-scoped institutional operational summary" })
  operationalSummary() {
    return this.analytics.operationalSummary();
  }

  @Get("enrollment-by-offering")
  @RequireAccess({ permissions: ["analytics.report.read"] })
  @ApiOperation({ summary: "Read bounded active enrollment counts by course offering" })
  enrollmentByOffering(@Query("limit") limit?: string) {
    return this.analytics.enrollmentByOffering(limit);
  }
 
  @Get("enrollment-by-program")
  @RequireAccess({ permissions: ["analytics.report.read"] })
  @ApiOperation({ summary: "Read bounded active enrollment totals grouped by active academic programme" })
  enrollmentByProgram(@Query("limit") limit?: string) {
    return this.analytics.enrollmentByProgram(limit);
  }
}
