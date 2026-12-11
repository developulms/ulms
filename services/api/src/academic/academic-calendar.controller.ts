import { Body, Controller, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { AcademicCalendarService } from "./academic-calendar.service";
import { AcademicCalendarTermLifecycleInput, ArchiveAcademicCalendarInput, CancelAcademicTermInput, CreateAcademicCalendarInput, ReopenAcademicCalendarInput, UpdateAcademicCalendarMetadataInput, UpdateAcademicCalendarTermsInput, RegisterAcademicTermDependencyInput, RestoreAcademicCalendarRevisionInput } from "./calendar.types";

@ApiTags("academic-calendars")
@Controller("academic/calendars")
export class AcademicCalendarController {
  constructor(private readonly calendars: AcademicCalendarService) {}

  @Post()
  @RequireAccess({ permissions: ["academic.calendar.create"] })
  @ApiOperation({ summary: "Create a draft academic calendar" })
  create(@Body() input: CreateAcademicCalendarInput) {
    return this.calendars.create(input);
  }

  @Get()
  @RequireAccess({ permissions: ["academic.calendar.read"] })
  @ApiOperation({ summary: "List tenant academic calendars" })
  list(@Query("limit") limit?: string) {
    return this.calendars.list(limit === undefined ? 25 : Number(limit));
  }


  @Get(":calendarId/revisions")
  @RequireAccess({ permissions: ["academic.calendar.read"] })
  @ApiOperation({ summary: "List immutable versions of a tenant academic calendar" })
  listRevisions(@Param("calendarId") calendarId: string, @Query("limit") limit?: string, @Query("before") before?: string) {
    return this.calendars.listRevisions(calendarId, limit === undefined ? 25 : Number(limit), before);
  }
  @Get(":calendarId")
  @RequireAccess({ permissions: ["academic.calendar.read"] })
  @ApiOperation({ summary: "Get an academic calendar and its terms" })
  getById(@Param("calendarId") calendarId: string) {
    return this.calendars.getById(calendarId);
  }


  @Patch(":calendarId")
  @RequireAccess({ permissions: ["academic.calendar.update"] })
  @ApiOperation({ summary: "Update draft academic calendar metadata using optimistic concurrency" })
  updateMetadata(
    @Param("calendarId") calendarId: string,
    @Body() input: UpdateAcademicCalendarMetadataInput
  ) {
    return this.calendars.updateMetadata(calendarId, input);
  }

  @Post(":calendarId/revisions/restore")
  @RequireAccess({ permissions: ["academic.calendar.revision.restore"] })
  @ApiOperation({ summary: "Restore a historical draft snapshot as a new immutable calendar revision" })
  restoreRevision(
    @Param("calendarId") calendarId: string,
    @Body() input: RestoreAcademicCalendarRevisionInput
  ) {
    return this.calendars.restoreRevision(calendarId, input);
  }

  @Patch(":calendarId/terms")
  @RequireAccess({ permissions: ["academic.calendar.update"] })
  @ApiOperation({ summary: "Replace terms on a draft academic calendar" })
  updateTerms(
    @Param("calendarId") calendarId: string,
    @Body() input: UpdateAcademicCalendarTermsInput
  ) {
    return this.calendars.updateTerms(calendarId, input);
  }



  @Patch(":calendarId/terms/:termCode/activate")
  @RequireAccess({ permissions: ["academic.calendar.term.activate"] })
  @ApiOperation({ summary: "Activate a scheduled term in a published calendar" })
  activateTerm(
    @Param("calendarId") calendarId: string,
    @Param("termCode") termCode: string,
    @Body() input: AcademicCalendarTermLifecycleInput
  ) {
    return this.calendars.activateTerm(calendarId, termCode, input);
  }

  @Get(":calendarId/terms/:termCode/dependencies")
  @RequireAccess({ permissions: ["academic.calendar.read"] })
  @ApiOperation({ summary: "List tenant-scoped dependencies registered against an academic term" })
  listTermDependencies(
    @Param("calendarId") calendarId: string,
    @Param("termCode") termCode: string
  ) {
    return this.calendars.listTermDependencies(calendarId, termCode);
  }

  @Post(":calendarId/terms/:termCode/dependencies")
  @RequireAccess({ permissions: ["academic.calendar.term.dependency.manage"] })
  @ApiOperation({ summary: "Register a tenant-scoped timetable, course, enrolment or other dependency against an academic term" })
  registerTermDependency(
    @Param("calendarId") calendarId: string,
    @Param("termCode") termCode: string,
    @Body() input: RegisterAcademicTermDependencyInput
  ) {
    return this.calendars.registerTermDependency(calendarId, termCode, input);
  }

  @Patch(":calendarId/terms/:termCode/dependencies/:dependencyId/release")
  @RequireAccess({ permissions: ["academic.calendar.term.dependency.manage"] })
  @ApiOperation({ summary: "Release a term dependency with a reason" })
  releaseTermDependency(
    @Param("calendarId") calendarId: string,
    @Param("termCode") termCode: string,
    @Param("dependencyId") dependencyId: string,
    @Body() input: { reason: string }
  ) {
    return this.calendars.releaseTermDependency(calendarId, termCode, dependencyId, input);
  }

  @Patch(":calendarId/terms/:termCode/cancel")
  @RequireAccess({ permissions: ["academic.calendar.term.cancel"] })
  @ApiOperation({ summary: "Cancel a scheduled term with dependency checks and an immutable reasoned revision" })
  cancelTerm(
    @Param("calendarId") calendarId: string,
    @Param("termCode") termCode: string,
    @Body() input: CancelAcademicTermInput
  ) {
    return this.calendars.cancelTerm(calendarId, termCode, input);
  }

  @Patch(":calendarId/terms/:termCode/complete")
  @RequireAccess({ permissions: ["academic.calendar.term.complete"] })
  @ApiOperation({ summary: "Complete the active term in a published calendar" })
  completeTerm(
    @Param("calendarId") calendarId: string,
    @Param("termCode") termCode: string,
    @Body() input: AcademicCalendarTermLifecycleInput
  ) {
    return this.calendars.completeTerm(calendarId, termCode, input);
  }

  @Patch(":calendarId/archive")
  @RequireAccess({ permissions: ["academic.calendar.archive"] })
  @ApiOperation({ summary: "Archive a published calendar when no term is active" })
  archive(
    @Param("calendarId") calendarId: string,
    @Body() input: ArchiveAcademicCalendarInput
  ) {
    return this.calendars.archive(calendarId, input);
  }

  @Patch(":calendarId/reopen")
  @RequireAccess({ permissions: ["academic.calendar.reopen"] })
  @ApiOperation({ summary: "Reopen a previously published archived calendar" })
  reopen(
    @Param("calendarId") calendarId: string,
    @Body() input: ReopenAcademicCalendarInput
  ) {
    return this.calendars.reopen(calendarId, input);
  }

  @Post(":calendarId/publish")
  @RequireAccess({ permissions: ["academic.calendar.publish"] })
  @ApiOperation({ summary: "Publish a validated academic calendar" })
  publish(@Param("calendarId") calendarId: string) {
    return this.calendars.publish(calendarId);
  }
}
