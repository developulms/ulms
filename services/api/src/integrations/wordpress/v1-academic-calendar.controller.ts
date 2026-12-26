import { BadRequestException, Controller, Get, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../../authorization/require-access.decorator";
import { AcademicCalendarService } from "../../academic/academic-calendar.service";

/** Stable, read-only WordPress integration surface. Only published calendars are exposed. */
@ApiTags("wordpress-v1-academic")
@Controller("v1/academic/calendars")
export class WordPressV1AcademicCalendarController {
  constructor(private readonly calendars: AcademicCalendarService) {}

  @Get()
  @RequireAccess({ permissions: ["academic.calendar.read"] })
  @ApiOperation({ summary: "List published tenant academic calendars for authorized WordPress integrations (API v1)" })
  async list(@Query("limit") limit?: string) {
    const safeLimit = limit === undefined ? 25 : Number(limit);
    if (!Number.isInteger(safeLimit) || safeLimit < 1 || safeLimit > 100) {
      throw new BadRequestException("limit must be an integer between 1 and 100.");
    }
    const calendars = await this.calendars.list(100);
    const items = calendars.filter((calendar) => calendar.status === "published").slice(0, safeLimit);
    return { items, limit: safeLimit };
  }
}
