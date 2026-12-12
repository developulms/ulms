import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { CreateSelfEnrollmentInput, InstitutionalResourceService, WithdrawSelfEnrollmentInput } from "./institutional-resource.service";

@ApiTags("academic-student-enrolment")
@Controller("academic/enrollments")
export class StudentEnrollmentController {
  constructor(private readonly enrollments: InstitutionalResourceService) {}

  @Get("me")
  @RequireAccess({ permissions: ["academic.enrollment.self.read"] })
  @ApiOperation({ summary: "List only the authenticated student's own enrolments" })
  listMyEnrollments() {
    return this.enrollments.listMyEnrollments();
  }

  @Get("me/available-offerings")
  @RequireAccess({ permissions: ["academic.enrollment.self.read"] })
  @ApiOperation({ summary: "List active offerings in the student's effective published programme curriculum" })
  listMyAvailableOfferings() {
    return this.enrollments.listMyAvailableOfferings();
  }

  @Post("me")
  @RequireAccess({ permissions: ["academic.enrollment.self.register"] })
  @ApiOperation({ summary: "Register the authenticated student in an active course offering" })
  createMyEnrollment(@Body() input: CreateSelfEnrollmentInput) {
    return this.enrollments.createMyEnrollment(input);
  }

  @Post("me/:enrollmentId/withdraw")
  @RequireAccess({ permissions: ["academic.enrollment.self.withdraw"] })
  @ApiOperation({ summary: "Withdraw the authenticated student's own active enrolment with a reason" })
  withdrawMyEnrollment(@Param("enrollmentId") enrollmentId: string, @Body() input: WithdrawSelfEnrollmentInput) {
    return this.enrollments.withdrawMyEnrollment(enrollmentId, input);
  }
}
