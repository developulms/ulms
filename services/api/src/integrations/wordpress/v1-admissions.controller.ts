import { Body, Controller, Get, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../../authorization/require-access.decorator";
import { AdmissionsService } from "../../admissions/admissions.service";
import type { SubmitAdmissionApplicationInput } from "../../admissions/admissions.types";

/** Tenant-scoped intake metadata and applicant-self operations for WordPress. */
@ApiTags("wordpress-v1-admissions")
@Controller("v1/admissions")
export class WordPressV1AdmissionsController {
  constructor(private readonly admissions: AdmissionsService) {}

  @Get("intakes")
  @RequireAccess({ permissions: ["admissions.intake.read"] })
  @ApiOperation({ summary: "List tenant admissions intake metadata for authorized WordPress integrations (API v1)" })
  listIntakes(@Query("programId") programId?: string, @Query("status") status?: string, @Query("limit") limit?: string) {
    return this.admissions.listIntakes({ programId, status, limit: limit ?? "50" });
  }

  @Get("me/applications")
  @RequireAccess({ permissions: ["admissions.application.self.read"] })
  @ApiOperation({ summary: "List only the authenticated applicant's own applications for a WordPress portal (API v1)" })
  listMyApplications(@Query("limit") limit?: string) {
    return this.admissions.listMyApplications({ limit: limit ?? "50" });
  }

  @Post("applications")
  @RequireAccess({ permissions: ["admissions.application.submit"] })
  @ApiOperation({ summary: "Submit an authenticated applicant's application through a WordPress portal (API v1)" })
  submitApplication(@Body() input: SubmitAdmissionApplicationInput) {
    return this.admissions.submitApplication(input);
  }
}
