import { Body, Controller, Get, Param, Post, Put } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { CreateLearningGradebookSchemeInput, GradeLearningSubmissionInput } from "./learning-gradebook.types";
import { LearningGradebookService } from "./learning-gradebook.service";

@ApiTags("learning-gradebook")
@Controller("learning")
export class LearningGradebookController {
  constructor(private readonly gradebook: LearningGradebookService) {}

  @Get("assignments/:assignmentId/gradebook")
  @RequireAccess({ permissions: ["learning.gradebook.read"] })
  @ApiOperation({ summary: "Read a bounded assignment gradebook with grade and pass-rate summary" })
  get(@Param("assignmentId") assignmentId: string) { return this.gradebook.get(assignmentId); }

  @Put("assignments/:assignmentId/gradebook/scheme")
  @RequireAccess({ permissions: ["learning.gradebook.manage"] })
  @ApiOperation({ summary: "Set immutable assignment maximum-points and pass-percentage rules before submissions begin" })
  createScheme(@Param("assignmentId") assignmentId: string, @Body() input: CreateLearningGradebookSchemeInput) {
    return this.gradebook.createScheme(assignmentId, input);
  }

  @Post("assignments/:assignmentId/submissions/:submissionId/grade")
  @RequireAccess({ permissions: ["learning.gradebook.grade"] })
  @ApiOperation({ summary: "Record an immutable grade for a final submission using configured assignment rules" })
  grade(
    @Param("assignmentId") assignmentId: string,
    @Param("submissionId") submissionId: string,
    @Body() input: GradeLearningSubmissionInput
  ) { return this.gradebook.grade(assignmentId, submissionId, input); }
}
