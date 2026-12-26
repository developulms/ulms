import { Controller, Get, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../../authorization/require-access.decorator";
import { AcademicCalendarService } from "../../academic/academic-calendar.service";

/** Stable, read-only WordPress integration surface. Tenant and permission checks remain mandatory. */
@ApiTags("wordpress-v1-academic")
@Controller("v1/academic/calendars")
export class WordPressV1AcademicCalendarController {
  constructor(private readonly calendars: AcademicCalendarService) {}

  @Get()
  @RequireAccess({ permissions: ["academic.calendar.read"] })
  @ApiOperation({ summary: "List tenant academic calendars for authorized WordPress integrations (API v1)" })
  list(@Query("limit") limit?: string) {
    return this.calendars.list(limit === undefined ? 25 : Number(limit));
  }
}
