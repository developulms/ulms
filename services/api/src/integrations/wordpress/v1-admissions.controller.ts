import { Controller, Get, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../../authorization/require-access.decorator";
import { AdmissionsService } from "../../admissions/admissions.service";

/** Admissions intake metadata only; applicant records are deliberately excluded from this integration surface. */
@ApiTags("wordpress-v1-admissions")
@Controller("v1/admissions/intakes")
export class WordPressV1AdmissionsController {
  constructor(private readonly admissions: AdmissionsService) {}

  @Get()
  @RequireAccess({ permissions: ["admissions.intake.read"] })
  @ApiOperation({ summary: "List tenant admissions intake metadata for authorized WordPress integrations (API v1)" })
  list(@Query("programId") programId?: string, @Query("status") status?: string, @Query("limit") limit?: string) {
    return this.admissions.listIntakes({ programId, status, limit: limit ?? "50" });
  }
}
