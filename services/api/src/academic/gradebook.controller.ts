import { Body, Controller, Get, Param, Post, Put, Query } from "@nestjs/common";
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

  @Get("offerings/:courseOfferingId/review-queue")
  @RequireAccess({ permissions: ["academic.gradebook.assessment.review.read"] })
  @ApiOperation({ summary: "List bounded submitted assessments awaiting independent review in the active tenant" })
  listReviewQueue(@Param("courseOfferingId") courseOfferingId: string) {
    return this.gradebook.listReviewQueue(courseOfferingId);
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

  @Get("offerings/:courseOfferingId/assessments/:assessmentId/entries/:enrollmentId/history")
  @RequireAccess({ permissions: ["academic.gradebook.score.history.read"] })
  @ApiOperation({ summary: "Read bounded tenant-scoped immutable score revision history for one active enrollment" })
  listScoreHistory(
    @Param("courseOfferingId") courseOfferingId: string,
    @Param("assessmentId") assessmentId: string,
    @Param("enrollmentId") enrollmentId: string
  ) {
    return this.gradebook.listScoreHistory(courseOfferingId, assessmentId, enrollmentId);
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

  @Post("offerings/:courseOfferingId/results/snapshots/:snapshotId/release")
  @RequireAccess({ permissions: ["academic.gradebook.course-results.release"] })
  @ApiOperation({ summary: "Commit an integrity-protected institutional RELEASE decision with an idempotency key" })
  releaseCourseResultsSnapshot(
    @Param("courseOfferingId") courseOfferingId: string,
    @Param("snapshotId") snapshotId: string,
    @Body() input: { reason: string; idempotencyKey: string }
  ) {
    return this.gradebook.transitionCourseResultRelease(courseOfferingId, snapshotId, "RELEASE", input);
  }

  @Post("offerings/:courseOfferingId/results/snapshots/:snapshotId/supersede")
  @RequireAccess({ permissions: ["academic.gradebook.course-results.supersede"] })
  @ApiOperation({ summary: "Commit a linked SUPERSEDE event replacing the current institutional result release" })
  supersedeCourseResultsRelease(
    @Param("courseOfferingId") courseOfferingId: string,
    @Param("snapshotId") snapshotId: string,
    @Body() input: { reason: string; idempotencyKey: string }
  ) {
    return this.gradebook.transitionCourseResultRelease(courseOfferingId, snapshotId, "SUPERSEDE", input);
  }

  @Post("offerings/:courseOfferingId/results/snapshots/:snapshotId/revoke")
  @RequireAccess({ permissions: ["academic.gradebook.course-results.revoke"] })
  @ApiOperation({ summary: "Commit a linked REVOKE event for the exact current institutional result release" })
  revokeCourseResultsRelease(
    @Param("courseOfferingId") courseOfferingId: string,
    @Param("snapshotId") snapshotId: string,
    @Body() input: { reason: string; idempotencyKey: string }
  ) {
    return this.gradebook.transitionCourseResultRelease(courseOfferingId, snapshotId, "REVOKE", input);
  }

  @Get("offerings/:courseOfferingId/results/released")
  @RequireAccess({ permissions: ["academic.gradebook.course-results.released.read"] })
  @ApiOperation({ summary: "Read the current institutional result release after verifying state, event and snapshot integrity" })
  getReleasedCourseResults(@Param("courseOfferingId") courseOfferingId: string) {
    return this.gradebook.getReleasedCourseResults(courseOfferingId);
  }

  @Get("offerings/:courseOfferingId/results/release-history")
  @RequireAccess({ permissions: ["academic.gradebook.course-results.released.read"] })
  @ApiOperation({ summary: "Read cursor-paginated append-only result-release events and verify their linked integrity chain" })
  listCourseResultReleaseHistory(@Param("courseOfferingId") courseOfferingId: string, @Query("cursor") cursor?: string) {
    return this.gradebook.listCourseResultReleaseHistory(courseOfferingId, cursor);
  }

  @Get("offerings/:courseOfferingId/student-account-links")
  @RequireAccess({ permissions: ["academic.records.student-identity.read"] })
  @ApiOperation({ summary: "Read bounded student account-to-record link status for an authorized course offering" })
  listOfferingStudentAccountLinks(@Param("courseOfferingId") courseOfferingId: string) {
    return this.gradebook.listOfferingStudentAccountLinks(courseOfferingId);
  }

  @Post("students/:studentResourceId/identity-links")
  @RequireAccess({ permissions: ["academic.records.student-identity.link"] })
  @ApiOperation({ summary: "Link a verified active student tenant account to one institutional student record" })
  createStudentIdentityLink(@Param("studentResourceId") studentResourceId: string, @Body() input: { subjectId: string }) {
    return this.gradebook.createStudentIdentityLink(studentResourceId, input);
  }

  @Post("students/:studentResourceId/identity-links/revoke")
  @RequireAccess({ permissions: ["academic.records.student-identity.revoke"] })
  @ApiOperation({ summary: "Revoke an active student account-to-record identity link with a reason" })
  revokeStudentIdentityLink(
    @Param("studentResourceId") studentResourceId: string,
    @Body() input: { subjectId: string; reason: string }
  ) {
    return this.gradebook.revokeStudentIdentityLink(studentResourceId, input);
  }

  @Get("me/released-result-history")
  @RequireAccess({ permissions: ["academic.records.student-released-results.self.read"] })
  @ApiOperation({ summary: "List currently released results for the student resolved from the active verified account identity link" })
  listMyReleasedResultHistory(@Query("cursor") cursor?: string) {
    return this.gradebook.listMyStudentReleasedResultHistory(cursor);
  }

  @Get("students/:studentResourceId/result-history")
  @RequireAccess({ permissions: ["academic.records.student-result-history.read"] })
  @ApiOperation({ summary: "Read all integrity-verified result snapshots for an authorized student record" })
  listStudentResultHistory(@Param("studentResourceId") studentResourceId: string, @Query("cursor") cursor?: string) {
    return this.gradebook.listStudentResultHistory(studentResourceId, cursor);
  }

  @Get("students/:studentResourceId/released-result-history")
  @RequireAccess({ permissions: ["academic.records.student-released-results.read"] })
  @ApiOperation({ summary: "Read only currently released results for an authorized student record" })
  listStudentReleasedResultHistory(@Param("studentResourceId") studentResourceId: string, @Query("cursor") cursor?: string) {
    return this.gradebook.listStudentReleasedResultHistory(studentResourceId, cursor);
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
