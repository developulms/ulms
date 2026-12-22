import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { LearningService } from "./learning.service";
import { CreateLearningAssignmentInput, ReviewLearningSubmissionInput, SubmitLearningAssignmentInput } from "./learning.types";

@ApiTags("learning")
@Controller("learning")
export class LearningController {
  constructor(private readonly learning: LearningService) {}

  @Get("courses/me")
  @RequireAccess({ permissions: ["learning.assignment.self.read"] })
  @ApiOperation({ summary: "List course spaces for the authenticated student's active enrolments" })
  listMyCourseSpaces() { return this.learning.listMyCourseSpaces(); }

  @Get("assignments/me")
  @RequireAccess({ permissions: ["learning.assignment.self.read"] })
  @ApiOperation({ summary: "List assignments for the authenticated student's active course enrolments" })
  listMyAssignments() { return this.learning.listMyAssignments(); }

  @Get("assignments")
  @RequireAccess({ permissions: ["learning.assignment.read"] })
  @ApiOperation({ summary: "List assignments for a course offering" })
  listAssignments(@Query("courseOfferingId") courseOfferingId: string) {
    return this.learning.listAssignments(courseOfferingId);
  }

  @Post("assignments")
  @RequireAccess({ permissions: ["learning.assignment.manage"] })
  @ApiOperation({ summary: "Create a draft assignment for an active course offering" })
  createAssignment(@Body() input: CreateLearningAssignmentInput) { return this.learning.createAssignment(input); }

  @Post("assignments/:assignmentId/publish")
  @RequireAccess({ permissions: ["learning.assignment.manage"] })
  @ApiOperation({ summary: "Publish a draft assignment" })
  publishAssignment(@Param("assignmentId") id: string) { return this.learning.publishAssignment(id); }

  @Post("assignments/:assignmentId/close")
  @RequireAccess({ permissions: ["learning.assignment.manage"] })
  @ApiOperation({ summary: "Close a published assignment and stop further submissions" })
  closeAssignment(@Param("assignmentId") id: string) { return this.learning.closeAssignment(id); }

  @Post("assignments/:assignmentId/submissions")
  @RequireAccess({ permissions: ["learning.assignment.submit"] })
  @ApiOperation({ summary: "Submit or resubmit text for an assignment" })
  submit(@Param("assignmentId") id: string, @Body() input: SubmitLearningAssignmentInput) {
    return this.learning.submit(id, input);
  }

  @Get("assignments/:assignmentId/submissions")
  @RequireAccess({ permissions: ["learning.submission.review"] })
  @ApiOperation({ summary: "List submissions for instructor review" })
  listSubmissions(@Param("assignmentId") id: string) { return this.learning.listSubmissions(id); }

  @Post("submissions/:submissionId/review")
  @RequireAccess({ permissions: ["learning.submission.review"] })
  @ApiOperation({ summary: "Record instructor feedback and return or review a submission" })
  review(@Param("submissionId") id: string, @Body() input: ReviewLearningSubmissionInput) {
    return this.learning.review(id, input);
  }
}
