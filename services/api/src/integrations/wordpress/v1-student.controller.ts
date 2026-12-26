import { Controller, Get, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../../authorization/require-access.decorator";
import { GradebookService } from "../../academic/gradebook.service";
import { InstitutionalResourceService } from "../../academic/institutional-resource.service";
import { StudentProfileService } from "../../people/student-profile.service";

/**
 * Read-only self-service endpoints for the authenticated student identity.
 * Every underlying service resolves the student from the active tenant identity
 * link; the caller cannot supply a student resource identifier.
 */
@ApiTags("wordpress-v1-student")
@Controller("v1/student/me")
export class WordPressV1StudentController {
  constructor(
    private readonly profiles: StudentProfileService,
    private readonly enrollments: InstitutionalResourceService,
    private readonly gradebook: GradebookService
  ) {}

  @Get("profile")
  @RequireAccess({ permissions: ["people.student.profile.self.read"] })
  @ApiOperation({ summary: "Read only the authenticated student's linked profile for a WordPress portal (API v1)" })
  getProfile() {
    return this.profiles.getMine();
  }

  @Get("enrollments")
  @RequireAccess({ permissions: ["academic.enrollment.self.read"] })
  @ApiOperation({ summary: "List only the authenticated student's own enrollments (API v1)" })
  listEnrollments() {
    return this.enrollments.listMyEnrollments();
  }

  @Get("available-offerings")
  @RequireAccess({ permissions: ["academic.enrollment.self.read"] })
  @ApiOperation({ summary: "List eligible active offerings available to the authenticated student (API v1)" })
  listAvailableOfferings() {
    return this.enrollments.listMyAvailableOfferings();
  }

  @Get("released-results")
  @RequireAccess({ permissions: ["academic.records.student-released-results.self.read"] })
  @ApiOperation({ summary: "List only the authenticated student's currently released result history (API v1)" })
  listReleasedResults(@Query("cursor") cursor?: string) {
    return this.gradebook.listMyStudentReleasedResultHistory(cursor);
  }
}
