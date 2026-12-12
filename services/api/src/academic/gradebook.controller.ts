import { Body, Controller, Get, Param, Patch, Post, Put, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { CreateGradeAssessmentInput, CreateGradeSchemeInput, ModerateGradeAssessmentInput, ReopenGradeAssessmentInput, SaveDraftGradeScoreInput } from "./gradebook.types";
import { GradebookService } from "./gradebook.service";

@ApiTags("academic-gradebook")
@Controller("academic/gradebook")
export class GradebookController {
  constructor(private readonly gradebook: GradebookService) {}

  @Get("offerings")
  @RequireAccess({ permissions: ["academic.gradebook.read"] })
  @ApiOperation({ summary: "List active course offerings available to the current tenant Gradebook" })
  listActiveOfferings() {
    return this.gradebook.listActiveOfferings();
  }

  @Get("offerings/:courseOfferingId/enrollments")
  @RequireAccess({ permissions: ["academic.gradebook.roster.read"] })
  @ApiOperation({ summary: "List bounded active enrollment identifiers for a course offering without student identity details" })
  listEnrollments(@Param("courseOfferingId") courseOfferingId: string) {
    return this.gradebook.listEnrollments(courseOfferingId);
  }

  @Get("offerings/:courseOfferingId/enrollment-identities")
  @RequireAccess({ permissions: ["academic.gradebook.identity.read"] })
  @ApiOperation({ summary: "Project explicitly linked student display identities for active course enrollments under a separate permission" })
  listEnrollmentIdentities(@Param("courseOfferingId") courseOfferingId: string) {
    return this.gradebook.listEnrollmentIdentities(courseOfferingId);
  }

  @Get("offerings/:courseOfferingId/assessments")
  @RequireAccess({ permissions: ["academic.gradebook.read"] })
  @ApiOperation({ summary: "List tenant-scoped assessments for a course offering" })
  listAssessments(@Param("courseOfferingId") courseOfferingId: string) {
    return this.gradebook.listAssessments(courseOfferingId);
  }

  @Get("offerings/:courseOfferingId/assessments/:assessmentId/entries")
  @RequireAccess({ permissions: ["academic.gradebook.score.read"] })
  @ApiOperation({ summary: "List bounded active-enrollment draft score entries for an open assessment" })
  listAssessmentEntries(
    @Param("courseOfferingId") courseOfferingId: string,
    @Param("assessmentId") assessmentId: string
  ) {
    return this.gradebook.listAssessmentEntries(courseOfferingId, assessmentId);
  }

  @Put("offerings/:courseOfferingId/assessments/:assessmentId/entries/:enrollmentId")
  @RequireAccess({ permissions: ["academic.gradebook.score.write"] })
  @ApiOperation({ summary: "Create or revise a draft score using an optimistic concurrency revision" })
  saveDraftScore(
    @Param("courseOfferingId") courseOfferingId: string,
    @Param("assessmentId") assessmentId: string,
    @Param("enrollmentId") enrollmentId: string,
    @Body() input: SaveDraftGradeScoreInput
  ) {
    return this.gradebook.saveDraftScore(courseOfferingId, assessmentId, enrollmentId, input);
  }

  @Post("offerings/:courseOfferingId/assessments/:assessmentId/submit")
  @RequireAccess({ permissions: ["academic.gradebook.assessment.submit"] })
  @ApiOperation({ summary: "Submit an assessment only after every active enrollment has a valid saved draft score" })
  submitAssessment(
    @Param("courseOfferingId") courseOfferingId: string,
    @Param("assessmentId") assessmentId: string
  ) {
    return this.gradebook.submitAssessment(courseOfferingId, assessmentId);
  }

  @Post("offerings/:courseOfferingId/assessments/:assessmentId/moderate")
  @RequireAccess({ permissions: ["academic.gradebook.assessment.moderate"] })
  @ApiOperation({ summary: "Record an independent approval or return decision for a submitted assessment" })
  moderateAssessment(
    @Param("courseOfferingId") courseOfferingId: string,
    @Param("assessmentId") assessmentId: string,
    @Body() input: ModerateGradeAssessmentInput
  ) {
    return this.gradebook.moderateAssessment(courseOfferingId, assessmentId, input);
  }

  @Post("offerings/:courseOfferingId/assessments/:assessmentId/reopen")
  @RequireAccess({ permissions: ["academic.gradebook.assessment.reopen"] })
  @ApiOperation({ summary: "Reopen returned work for correction by its original submitter" })
  reopenRejectedAssessment(
    @Param("courseOfferingId") courseOfferingId: string,
    @Param("assessmentId") assessmentId: string,
    @Body() input: ReopenGradeAssessmentInput
  ) {
    return this.gradebook.reopenRejectedAssessment(courseOfferingId, assessmentId, input);
  }

  @Get("offerings/:courseOfferingId/assessments/:assessmentId/moderation-history")
  @RequireAccess({ permissions: ["academic.gradebook.assessment.moderate"] })
  @ApiOperation({ summary: "Read the immutable moderation decision history for an assessment" })
  listModerationHistory(
    @Param("courseOfferingId") courseOfferingId: string,
    @Param("assessmentId") assessmentId: string
  ) {
    return this.gradebook.listModerationHistory(courseOfferingId, assessmentId);
  }

  @Post("offerings/:courseOfferingId/assessments/:assessmentId/publish")
  @RequireAccess({ permissions: ["academic.gradebook.results.publish"] })
  @ApiOperation({ summary: "Publish only independently approved assessments with distinct submitter and moderator attribution" })
  publishAssessment(@Param("courseOfferingId") courseOfferingId: string, @Param("assessmentId") assessmentId: string) {
    return this.gradebook.publishAssessment(courseOfferingId, assessmentId);
  }

  @Post("offerings/:courseOfferingId/results/snapshots")
  @RequireAccess({ permissions: ["academic.gradebook.course-results.snapshot.create"] })
  @ApiOperation({ summary: "Create an append-only SHA-256 integrity-protected snapshot of the current weighted course results" })
  createCourseResultsSnapshot(@Param("courseOfferingId") courseOfferingId: string) {
    return this.gradebook.createCourseResultsSnapshot(courseOfferingId);
  }

  @Get("offerings/:courseOfferingId/results/snapshots")
  @RequireAccess({ permissions: ["academic.gradebook.course-results.snapshot.read"] })
  @ApiOperation({ summary: "List bounded cursor-paginated course result snapshots after verifying each source hash" })
  listCourseResultsSnapshots(@Param("courseOfferingId") courseOfferingId: string, @Query("cursor") cursor?: string) {
    return this.gradebook.listCourseResultsSnapshots(courseOfferingId, cursor);
  }

  @Get("offerings/:courseOfferingId/results/releases")
  @RequireAccess({ permissions: ["academic.gradebook.course-results.release.read"] })
  @ApiOperation({ summary: "Read bounded audit history of result release, supersession and revocation batches" })
  listCourseResultsReleases(@Param("courseOfferingId") courseOfferingId: string) {
    return this.gradebook.listCourseResultsReleases(courseOfferingId);
  }

  @Post("offerings/:courseOfferingId/results/snapshots/:snapshotId/release")
  @RequireAccess({ permissions: ["academic.gradebook.course-results.release"] })
  @ApiOperation({ summary: "Release an integrity-verified result snapshot to every explicitly linked active student in the offering" })
  releaseCourseResultsSnapshot(
    @Param("courseOfferingId") courseOfferingId: string,
    @Param("snapshotId") snapshotId: string,
    @Body() input: { reason: string }
  ) {
    return this.gradebook.releaseCourseResultsSnapshot(courseOfferingId, snapshotId, input);
  }

  @Patch("offerings/:courseOfferingId/results/releases/:releaseEventId/revoke")
  @RequireAccess({ permissions: ["academic.gradebook.course-results.revoke"] })
  @ApiOperation({ summary: "Revoke a previously released result batch with a reason" })
  revokeCourseResultsRelease(
    @Param("courseOfferingId") courseOfferingId: string,
    @Param("releaseEventId") releaseEventId: string,
    @Body() input: { reason: string }
  ) {
    return this.gradebook.revokeCourseResultsRelease(courseOfferingId, releaseEventId, input);
  }

  @Get("me/released-result-history")
  @RequireAccess({ permissions: ["academic.gradebook.student-results.read"] })
  @ApiOperation({ summary: "List only currently released result snapshots for the student linked to the authenticated tenant membership" })
  listMyReleasedResultHistory(@Query("cursor") cursor?: string) {
    return this.gradebook.listMyReleasedResultHistory(cursor);
  }

  @Get("offerings/:courseOfferingId/results")
  @RequireAccess({ permissions: ["academic.gradebook.course-results.read"] })
  @ApiOperation({ summary: "Calculate weighted course results from published assessments and the trusted active enrollment roster" })
  calculateCourseResults(@Param("courseOfferingId") courseOfferingId: string) {
    return this.gradebook.calculateCourseResults(courseOfferingId);
  }

  @Get("offerings/:courseOfferingId/grading-schemes")
  @RequireAccess({ permissions: ["academic.gradebook.grading-scheme.read"] })
  @ApiOperation({ summary: "List immutable versioned grading schemes for an authorized course offering" })
  listGradingSchemes(@Param("courseOfferingId") courseOfferingId: string) {
    return this.gradebook.listGradingSchemes(courseOfferingId);
  }

  @Post("offerings/:courseOfferingId/grading-schemes")
  @RequireAccess({ permissions: ["academic.gradebook.grading-scheme.create"] })
  @ApiOperation({ summary: "Create an immutable draft grading scheme version for a course offering" })
  createGradingScheme(@Param("courseOfferingId") courseOfferingId: string, @Body() input: CreateGradeSchemeInput) {
    return this.gradebook.createGradingScheme(courseOfferingId, input);
  }

  @Post("offerings/:courseOfferingId/grading-schemes/:gradingSchemeId/activate")
  @RequireAccess({ permissions: ["academic.gradebook.grading-scheme.activate"] })
  @ApiOperation({ summary: "Atomically activate a draft grading scheme and retire the previous active version" })
  activateGradingScheme(@Param("courseOfferingId") courseOfferingId: string, @Param("gradingSchemeId") gradingSchemeId: string) {
    return this.gradebook.activateGradingScheme(courseOfferingId, gradingSchemeId);
  }

  @Post("offerings/:courseOfferingId/grading-schemes/:gradingSchemeId/retire")
  @RequireAccess({ permissions: ["academic.gradebook.grading-scheme.retire"] })
  @ApiOperation({ summary: "Retire the active grading scheme for a course offering" })
  retireGradingScheme(@Param("courseOfferingId") courseOfferingId: string, @Param("gradingSchemeId") gradingSchemeId: string) {
    return this.gradebook.retireGradingScheme(courseOfferingId, gradingSchemeId);
  }

  @Post("offerings/:courseOfferingId/assessments")
  @RequireAccess({ permissions: ["academic.gradebook.assessment.create"] })
  @ApiOperation({ summary: "Create a draft assessment within the course offering's 100 percent weight budget" })
  createAssessment(@Param("courseOfferingId") courseOfferingId: string, @Body() input: CreateGradeAssessmentInput) {
    return this.gradebook.createAssessment(courseOfferingId, input);
  }

  @Post("offerings/:courseOfferingId/assessments/:assessmentId/open")
  @RequireAccess({ permissions: ["academic.gradebook.assessment.open"] })
  @ApiOperation({ summary: "Open a draft assessment after validating the complete course weight budget" })
  openAssessment(
    @Param("courseOfferingId") courseOfferingId: string,
    @Param("assessmentId") assessmentId: string
  ) {
    return this.gradebook.openAssessment(courseOfferingId, assessmentId);
  }
}
