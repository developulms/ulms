import { Body, Controller, Get, Param, Post, Query, Put } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { CreateTimetableInput, PublishTimetableInput, UpdateTimetableInput } from "./timetable.types";
import { TimetableService } from "./timetable.service";

@ApiTags("academic-timetables")
@Controller("academic/timetables")
export class TimetableController {
  constructor(private readonly timetables: TimetableService) {}

  @Get()
  @RequireAccess({ permissions: ["academic.timetable.read"] })
  @ApiOperation({ summary: "List timetables for the current tenant" })
  list(@Query("limit") limit?: string) {
    return this.timetables.list(limit === undefined ? 50 : Number(limit));
  }

  @Get(":calendarId/:termCode")
  @RequireAccess({ permissions: ["academic.timetable.read"] })
  @ApiOperation({ summary: "Get a tenant timetable for an academic calendar term" })
  get(@Param("calendarId") calendarId: string, @Param("termCode") termCode: string) {
    return this.timetables.get(calendarId, termCode);
  }

  @Post()
  @RequireAccess({ permissions: ["academic.timetable.create"] })
  @ApiOperation({ summary: "Create a draft timetable for a published academic term" })
  create(@Body() input: CreateTimetableInput) {
    return this.timetables.create(input);
  }

  @Put(":calendarId/:termCode")
  @RequireAccess({ permissions: ["academic.timetable.update"] })
  @ApiOperation({ summary: "Replace draft timetable slots using optimistic concurrency" })
  update(@Param("calendarId") calendarId: string, @Param("termCode") termCode: string, @Body() input: UpdateTimetableInput) {
    return this.timetables.update(calendarId, termCode, input);
  }

  @Post(":calendarId/:termCode/publish")
  @RequireAccess({ permissions: ["academic.timetable.publish"] })
  @ApiOperation({ summary: "Publish a draft timetable for an academic term" })
  publish(@Param("calendarId") calendarId: string, @Param("termCode") termCode: string, @Body() input: PublishTimetableInput) {
    return this.timetables.publish(calendarId, termCode, input);
  }
}
