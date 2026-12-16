import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequireAccess } from "../authorization/require-access.decorator";
import { AdmissionsService } from "./admissions.service";
import {
  AdmissionApplicationLifecycleInput, AdmissionApplicationWithdrawalInput, AdmissionDecisionInput, CreateAdmissionsIntakeInput,
  IntakeLifecycleInput, SubmitAdmissionApplicationInput
} from "./admissions.types";

@ApiTags("admissions")
@Controller("admissions")
export class AdmissionsController {
  constructor(private readonly admissions: AdmissionsService) {}

  @Get("intakes")
  @RequireAccess({ permissions: ["admissions.intake.read"] })
  @ApiOperation({ summary: "List tenant-scoped admissions intakes" })
  listIntakes(@Query("programId") programId?: string, @Query("status") status?: string, @Query("limit") limit?: string) {
    return this.admissions.listIntakes({ programId, status, limit });
  }

  @Post("intakes")
  @RequireAccess({ permissions: ["admissions.intake.create"] })
  @ApiOperation({ summary: "Create a draft admissions intake for an active academic programme" })
  createIntake(@Body() input: CreateAdmissionsIntakeInput) {
    return this.admissions.createIntake(input);
  }

  @Post("intakes/:intakeId/open")
  @RequireAccess({ permissions: ["admissions.intake.manage"] })
  @ApiOperation({ summary: "Open an intake within its configured application window" })
  openIntake(@Param("intakeId") intakeId: string, @Body() input: IntakeLifecycleInput) {
    return this.admissions.openIntake(intakeId, input);
  }

  @Post("intakes/:intakeId/close")
  @RequireAccess({ permissions: ["admissions.intake.manage"] })
  @ApiOperation({ summary: "Close an open admissions intake" })
  closeIntake(@Param("intakeId") intakeId: string, @Body() input: IntakeLifecycleInput) {
    return this.admissions.closeIntake(intakeId, input);
  }

  @Post("applications")
  @RequireAccess({ permissions: ["admissions.application.submit"] })
  @ApiOperation({ summary: "Submit an authenticated applicant's admission application" })
  submitApplication(@Body() input: SubmitAdmissionApplicationInput) {
    return this.admissions.submitApplication(input);
  }

  @Get("applications")
  @RequireAccess({ permissions: ["admissions.application.read"] })
  @ApiOperation({ summary: "List tenant-scoped applications for admissions reviewers" })
  listApplications(@Query("intakeId") intakeId?: string, @Query("status") status?: string, @Query("limit") limit?: string) {
    return this.admissions.listApplications({ intakeId, status, limit });
  }

  @Get("me/applications")
  @RequireAccess({ permissions: ["admissions.application.self.read"] })
  @ApiOperation({ summary: "List only the authenticated applicant's applications" })
  listMyApplications(@Query("limit") limit?: string) {
    return this.admissions.listMyApplications({ limit });
  }

  @Post("applications/:applicationId/review")
  @RequireAccess({ permissions: ["admissions.application.review"] })
  @ApiOperation({ summary: "Start review of a submitted admission application" })
  startReview(@Param("applicationId") applicationId: string, @Body() input: AdmissionApplicationLifecycleInput) {
    return this.admissions.startReview(applicationId, input);
  }

  @Post("applications/:applicationId/decision")
  @RequireAccess({ permissions: ["admissions.application.decide"] })
  @ApiOperation({ summary: "Record a reasoned acceptance or rejection decision" })
  decideApplication(@Param("applicationId") applicationId: string, @Body() input: AdmissionDecisionInput) {
    return this.admissions.decideApplication(applicationId, input);
  }

  @Post("applications/:applicationId/provision-student")
  @RequireAccess({ permissions: ["admissions.application.provision"] })
  @ApiOperation({ summary: "Create a student registry record and active identity link for an accepted applicant with an existing student tenant membership" })
  provisionAcceptedApplicationStudent(@Param("applicationId") applicationId: string, @Body() input: { expectedUpdatedAt: string }) {
    return this.admissions.provisionAcceptedApplicationStudent(applicationId, input);
  }

  @Post("applications/:applicationId/withdraw")
  @RequireAccess({ permissions: ["admissions.application.withdraw"] })
  @ApiOperation({ summary: "Withdraw the authenticated applicant's pending application" })
  withdrawApplication(@Param("applicationId") applicationId: string, @Body() input: AdmissionApplicationWithdrawalInput) {
    return this.admissions.withdrawApplication(applicationId, input);
  }
}
