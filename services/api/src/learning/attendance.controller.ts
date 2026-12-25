import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { AttendanceService } from "./attendance.service";

@ApiTags("attendance")
@Controller("learning/attendance")
export class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Get("sessions")
  @RequireAccess({ permissions: ["attendance.session.read"] })
  @ApiOperation({ summary: "List attendance sessions for the active tenant" })
  listSessions(@Query("courseOfferingId") courseOfferingId?: string, @Query("limit") limit?: string) {
    return this.attendance.listSessions(courseOfferingId, limit === undefined ? 100 : Number(limit));
  }

  @Post("sessions")
  @RequireAccess({ permissions: ["attendance.session.manage"] })
  @ApiOperation({ summary: "Create a scheduled attendance session for an active course offering" })
  createSession(@Body() input: unknown) { return this.attendance.createSession(input); }

  @Post("sessions/:sessionId/open")
  @RequireAccess({ permissions: ["attendance.session.manage"] })
  @ApiOperation({ summary: "Open a scheduled attendance session within its time window" })
  openSession(@Param("sessionId") id: string, @Body() input: { expectedUpdatedAt: string }) {
    return this.attendance.openSession(id, input?.expectedUpdatedAt);
  }

  @Post("sessions/:sessionId/close")
  @RequireAccess({ permissions: ["attendance.session.manage"] })
  @ApiOperation({ summary: "Close an open attendance session" })
  closeSession(@Param("sessionId") id: string, @Body() input: { expectedUpdatedAt: string }) {
    return this.attendance.closeSession(id, input?.expectedUpdatedAt);
  }

  @Post("sessions/:sessionId/cancel")
  @RequireAccess({ permissions: ["attendance.session.manage"] })
  @ApiOperation({ summary: "Cancel an empty scheduled attendance session with a reason" })
  cancelSession(@Param("sessionId") id: string, @Body() input: unknown) {
    return this.attendance.cancelSession(id, input);
  }

  @Post("sessions/:sessionId/records")
  @RequireAccess({ permissions: ["attendance.mark"] })
  @ApiOperation({ summary: "Record or correct attendance for an active course enrollment" })
  recordAttendance(@Param("sessionId") id: string, @Body() input: unknown) {
    return this.attendance.recordAttendance(id, input);
  }

  @Get("sessions/:sessionId/records")
  @RequireAccess({ permissions: ["attendance.read"] })
  @ApiOperation({ summary: "List attendance records for a session" })
  listRecords(@Param("sessionId") id: string, @Query("limit") limit?: string) {
    return this.attendance.listRecords(id, limit === undefined ? 200 : Number(limit));
  }
}
