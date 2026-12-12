import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { Filter } from "mongodb";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { AuthorizationService } from "../authorization/authorization.service";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollection, TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import {
  AdmissionApplicationDocument, AdmissionApplicationLifecycleInput, AdmissionApplicationWithdrawalInput, AdmissionDecisionInput,
  AdmissionsIntakeDocument, CreateAdmissionsIntakeInput, IntakeLifecycleInput,
  SubmitAdmissionApplicationInput
} from "./admissions.types";
import {
  validateAdmissionDecision, validateApplicationLifecycle, validateApplicationWithdrawal, validateCreateAdmissionsIntake,
  validateIntakeLifecycle, validateSubmitAdmissionApplication
} from "./admissions.validation";

interface ProgramResource extends TenantOwnedDocument {
  _id: string;
  resourceType: string;
  resourceId: string;
  displayName: string;
  status: string;
}

@Injectable()
export class AdmissionsService {
  constructor(
    private readonly mongo: MongoService,
    private readonly tenantContext: TenantContextService,
    private readonly authorization: AuthorizationService,
    private readonly outbox: OutboxWriter,
    private readonly collections: TenantMongoCollectionFactory
  ) {}

  private get intakes(): TenantMongoCollection<AdmissionsIntakeDocument> {
    return this.collections.forCollection<AdmissionsIntakeDocument>("admissions_intakes");
  }
  private get applications(): TenantMongoCollection<AdmissionApplicationDocument> {
    return this.collections.forCollection<AdmissionApplicationDocument>("admission_applications");
  }
  private get programs(): TenantMongoCollection<ProgramResource> {
    return this.collections.forCollection<ProgramResource>("tenant_resource_registry");
  }

  private assertId(value: string, label: string): void {
    if (typeof value !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(value)) {
      throw new BadRequestException(`A valid ${label} is required.`);
    }
  }

  private authorize(type: string, id: string, permission: string): void {
    const context = this.tenantContext.require();
    this.authorization.assertCurrentAllowed(
      { type, id, tenantId: context.tenantId }, permission, { requiredPermissions: [permission] }
    );
  }

  async listIntakes(input: { programId?: string; status?: string; limit?: string | number } = {}) {
    const context = this.tenantContext.require();
    this.authorize("admissions-intake-list", context.tenantId, "admissions.intake.read");
    const filter: Filter<AdmissionsIntakeDocument> = {};
    if (input.programId !== undefined) {
      if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(input.programId)) throw new BadRequestException("Invalid programme identifier.");
      filter.programId = input.programId;
    }
    if (input.status !== undefined) {
      if (!["draft", "open", "closed"].includes(input.status)) throw new BadRequestException("Invalid intake status.");
      filter.status = input.status as AdmissionsIntakeDocument["status"];
    }
    const limit = input.limit === undefined ? 50 : Number(input.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new BadRequestException("Limit must be from 1 to 100.");
    const items = await this.intakes.find(filter).sort({ opensAt: -1, _id: 1 }).limit(limit).toArray();
    return { items: items.map(item => this.intakeProjection(item)), limit };
  }

  async createIntake(input: CreateAdmissionsIntakeInput) {
    try { validateCreateAdmissionsIntake(input); } catch (error) { throw new BadRequestException(error instanceof Error ? error.message : "Invalid intake."); }
    const context = this.tenantContext.require();
    this.authorize("admissions-intake", input.programId, "admissions.intake.create");
    return this.mongo.withTransaction(async session => {
      const program = await this.programs.findOne({ resourceType: "academic_program", resourceId: input.programId, status: "active" }, session);
      if (!program) throw new NotFoundException("An active academic programme was not found in this tenant.");
      const duplicate = await this.intakes.findOne({ programId: input.programId, code: input.code }, session);
      if (duplicate) throw new ConflictException("This intake code already exists for the selected programme.");
      const now = new Date();
      const intake: AdmissionsIntakeDocument = {
        _id: randomUUID(), tenantId: context.tenantId, programId: input.programId,
        code: input.code, name: input.name.trim(), opensAt: new Date(input.opensAt), closesAt: new Date(input.closesAt),
        minimumQualificationScore: input.minimumQualificationScore,
        acceptedQualificationCodes: [...input.acceptedQualificationCodes],
        status: "draft", createdBy: context.subjectId, updatedBy: context.subjectId, createdAt: now, updatedAt: now
      };
      await this.intakes.insertOne(intake, session);
      await this.outbox.append({
        eventType: "admissions.intake.created", schemaVersion: 1, aggregateType: "admissions-intake",
        aggregateId: intake._id, payload: { programId: intake.programId, code: intake.code, actorSubjectId: context.subjectId }
      }, session);
      return this.intakeProjection(intake);
    }).catch(error => {
      const code = error && typeof error === "object" && "code" in error
        ? (error as { code?: unknown }).code : undefined;
      if (code === 11000) throw new ConflictException("This intake code already exists for the selected programme.");
      throw error;
    });
  }

  async openIntake(intakeId: string, input: IntakeLifecycleInput) {
    this.assertId(intakeId, "intake identifier");
    try { validateIntakeLifecycle(input); } catch (error) { throw new BadRequestException(error instanceof Error ? error.message : "Invalid lifecycle input."); }
    this.authorize("admissions-intake", intakeId, "admissions.intake.manage");
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async session => {
      const current = await this.intakes.findOne({ _id: intakeId }, session);
      if (!current) throw new NotFoundException("Admissions intake was not found.");
      if (current.status === "open") throw new ConflictException("The intake is already open.");
      if (current.status === "closed") throw new ConflictException("A closed intake cannot be reopened; create a new intake version.");
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) throw new ConflictException("The intake changed; reload before opening.");
      const now = new Date();
      if (now < current.opensAt || now >= current.closesAt) throw new ConflictException("The intake can open only within its configured application window.");
      const updatedAt = new Date(Math.max(now.getTime(), current.updatedAt.getTime() + 1));
      const result = await this.intakes.updateOne({ _id: intakeId, status: "draft", updatedAt: current.updatedAt },
        { $set: { status: "open", openedAt: now, openedBy: context.subjectId, updatedAt, updatedBy: context.subjectId } }, session);
      if (result.modifiedCount !== 1) throw new ConflictException("The intake changed concurrently.");
      await this.outbox.append({ eventType: "admissions.intake.opened", schemaVersion: 1, aggregateType: "admissions-intake", aggregateId: intakeId,
        payload: { programId: current.programId, actorSubjectId: context.subjectId } }, session);
      return this.intakeProjection({ ...current, status: "open", openedAt: now, openedBy: context.subjectId, updatedAt, updatedBy: context.subjectId });
    });
  }

  async closeIntake(intakeId: string, input: IntakeLifecycleInput) {
    this.assertId(intakeId, "intake identifier");
    try { validateIntakeLifecycle(input); } catch (error) { throw new BadRequestException(error instanceof Error ? error.message : "Invalid lifecycle input."); }
    this.authorize("admissions-intake", intakeId, "admissions.intake.manage");
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async session => {
      const current = await this.intakes.findOne({ _id: intakeId }, session);
      if (!current) throw new NotFoundException("Admissions intake was not found.");
      if (current.status !== "open") throw new ConflictException("Only an open intake can be closed.");
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) throw new ConflictException("The intake changed; reload before closing.");
      const now = new Date();
      const updatedAt = new Date(Math.max(now.getTime(), current.updatedAt.getTime() + 1));
      const result = await this.intakes.updateOne({ _id: intakeId, status: "open", updatedAt: current.updatedAt },
        { $set: { status: "closed", closedAt: now, closedBy: context.subjectId, updatedAt, updatedBy: context.subjectId } }, session);
      if (result.modifiedCount !== 1) throw new ConflictException("The intake changed concurrently.");
      await this.outbox.append({ eventType: "admissions.intake.closed", schemaVersion: 1, aggregateType: "admissions-intake", aggregateId: intakeId,
        payload: { programId: current.programId, actorSubjectId: context.subjectId } }, session);
      return this.intakeProjection({ ...current, status: "closed", closedAt: now, closedBy: context.subjectId, updatedAt, updatedBy: context.subjectId });
    });
  }

  async submitApplication(input: SubmitAdmissionApplicationInput) {
    try { validateSubmitAdmissionApplication(input); } catch (error) { throw new BadRequestException(error instanceof Error ? error.message : "Invalid application."); }
    const context = this.tenantContext.require();
    this.authorize("admission-application", input.intakeId, "admissions.application.submit");
    return this.mongo.withTransaction(async session => {
      const intake = await this.intakes.findOne({ _id: input.intakeId, status: "open" }, session);
      if (!intake) throw new ConflictException("Applications can be submitted only to an open intake.");
      const now = new Date();
      if (now < intake.opensAt || now >= intake.closesAt) throw new ConflictException("The configured application window is not currently open.");
      const program = await this.programs.findOne({ resourceType: "academic_program", resourceId: intake.programId, status: "active" }, session);
      if (!program) throw new ConflictException("The academic programme is no longer active.");
      const existing = await this.applications.findOne({ intakeId: intake._id, applicantSubjectId: context.subjectId }, session);
      if (existing) throw new ConflictException("An application already exists for this account and intake.");
      const eligibilityReasons: string[] = [];
      if (!intake.acceptedQualificationCodes.includes(input.qualificationCode)) eligibilityReasons.push("The prior qualification is not accepted for this intake.");
      if (input.qualificationScore < intake.minimumQualificationScore) eligibilityReasons.push("The qualification score is below the intake minimum.");
      const application: AdmissionApplicationDocument = {
        _id: randomUUID(), tenantId: context.tenantId, intakeId: intake._id, programId: intake.programId,
        applicantSubjectId: context.subjectId, applicantName: input.applicantName.trim(),
        contactEmail: input.contactEmail.trim().toLowerCase(), qualificationCode: input.qualificationCode,
        qualificationScore: input.qualificationScore,
        eligibilityStatus: eligibilityReasons.length === 0 ? "eligible" : "ineligible",
        eligibilityReasons, status: "submitted", submittedAt: now, createdAt: now, updatedAt: now
      };
      await this.applications.insertOne(application, session);
      await this.outbox.append({ eventType: "admissions.application.submitted", schemaVersion: 1, aggregateType: "admission-application",
        aggregateId: application._id, payload: { intakeId: intake._id, programId: intake.programId, eligibilityStatus: application.eligibilityStatus, actorSubjectId: context.subjectId } }, session);
      return this.applicationProjection(application);
    }).catch(error => {
      const code = error && typeof error === "object" && "code" in error
        ? (error as { code?: unknown }).code : undefined;
      if (code === 11000) throw new ConflictException("An application already exists for this account and intake.");
      throw error;
    });
  }

  async listApplications(input: { intakeId?: string; status?: string; limit?: string | number } = {}) {
    const context = this.tenantContext.require();
    this.authorize("admission-application-list", context.tenantId, "admissions.application.read");
    const filter: Filter<AdmissionApplicationDocument> = {};
    if (input.intakeId !== undefined) {
      if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(input.intakeId)) throw new BadRequestException("Invalid intake identifier.");
      filter.intakeId = input.intakeId;
    }
    if (input.status !== undefined) {
      if (!["submitted", "under_review", "accepted", "rejected", "withdrawn"].includes(input.status)) throw new BadRequestException("Invalid application status.");
      filter.status = input.status as AdmissionApplicationDocument["status"];
    }
    const limit = input.limit === undefined ? 50 : Number(input.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new BadRequestException("Limit must be from 1 to 100.");
    const items = await this.applications.find(filter).sort({ submittedAt: 1, _id: 1 }).limit(limit).toArray();
    return { items: items.map(item => this.applicationProjection(item)), limit };
  }

  async listMyApplications(input: { limit?: string | number } = {}) {
    const context = this.tenantContext.require();
    this.authorize("admission-application-self-list", context.subjectId, "admissions.application.self.read");
    const limit = input.limit === undefined ? 50 : Number(input.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new BadRequestException("Limit must be from 1 to 100.");
    const items = await this.applications.find({ applicantSubjectId: context.subjectId }).sort({ submittedAt: -1, _id: 1 }).limit(limit).toArray();
    return { items: items.map(item => this.applicationProjection(item)), limit };
  }

  async startReview(applicationId: string, input: AdmissionApplicationLifecycleInput) {
    this.assertId(applicationId, "application identifier");
    try { validateApplicationLifecycle(input); } catch (error) { throw new BadRequestException(error instanceof Error ? error.message : "Invalid review input."); }
    this.authorize("admission-application", applicationId, "admissions.application.review");
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async session => {
      const current = await this.applications.findOne({ _id: applicationId }, session);
      if (!current) throw new NotFoundException("Admission application was not found.");
      if (current.applicantSubjectId === context.subjectId) throw new ForbiddenException("Applicants cannot review their own applications.");
      if (current.status !== "submitted") throw new ConflictException("Only a submitted application can enter review.");
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) throw new ConflictException("The application changed; reload before review.");
      const now = new Date();
      const updatedAt = new Date(Math.max(now.getTime(), current.updatedAt.getTime() + 1));
      const result = await this.applications.updateOne({ _id: applicationId, status: "submitted", updatedAt: current.updatedAt },
        { $set: { status: "under_review", reviewStartedAt: now, reviewStartedBy: context.subjectId, updatedAt } }, session);
      if (result.modifiedCount !== 1) throw new ConflictException("The application changed concurrently.");
      await this.outbox.append({ eventType: "admissions.application.review.started", schemaVersion: 1, aggregateType: "admission-application",
        aggregateId: applicationId, payload: { intakeId: current.intakeId, actorSubjectId: context.subjectId } }, session);
      return this.applicationProjection({ ...current, status: "under_review", reviewStartedAt: now, reviewStartedBy: context.subjectId, updatedAt });
    });
  }

  async decideApplication(applicationId: string, input: AdmissionDecisionInput) {
    this.assertId(applicationId, "application identifier");
    try { validateAdmissionDecision(input); } catch (error) { throw new BadRequestException(error instanceof Error ? error.message : "Invalid decision."); }
    this.authorize("admission-application", applicationId, "admissions.application.decide");
    const context = this.tenantContext.require();
    return this.mongo.withTransaction(async session => {
      const current = await this.applications.findOne({ _id: applicationId }, session);
      if (!current) throw new NotFoundException("Admission application was not found.");
      if (current.applicantSubjectId === context.subjectId) throw new ForbiddenException("Applicants cannot decide their own applications.");
      if (current.status !== "under_review") throw new ConflictException("Only an application under review can receive a decision.");
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) throw new ConflictException("The application changed; reload before deciding.");
      if (input.decision === "accepted" && current.eligibilityStatus !== "eligible") throw new ConflictException("An ineligible application cannot be accepted.");
      const now = new Date();
      const updatedAt = new Date(Math.max(now.getTime(), current.updatedAt.getTime() + 1));
      const result = await this.applications.updateOne({ _id: applicationId, status: "under_review", updatedAt: current.updatedAt },
        { $set: { status: input.decision, decidedAt: now, decidedBy: context.subjectId, decisionReason: input.reason.trim(), updatedAt } }, session);
      if (result.modifiedCount !== 1) throw new ConflictException("The application changed concurrently.");
      await this.outbox.append({ eventType: "admissions.application.decision.recorded", schemaVersion: 1, aggregateType: "admission-application",
        aggregateId: applicationId, payload: { intakeId: current.intakeId, decision: input.decision, actorSubjectId: context.subjectId, reason: input.reason.trim() } }, session);
      return this.applicationProjection({ ...current, status: input.decision, decidedAt: now, decidedBy: context.subjectId, decisionReason: input.reason.trim(), updatedAt });
    });
  }

  async withdrawApplication(applicationId: string, input: AdmissionApplicationWithdrawalInput) {
    this.assertId(applicationId, "application identifier");
    try { validateApplicationWithdrawal(input); } catch (error) { throw new BadRequestException(error instanceof Error ? error.message : "Invalid withdrawal."); }
    const context = this.tenantContext.require();
    this.authorize("admission-application-self", applicationId, "admissions.application.withdraw");
    return this.mongo.withTransaction(async session => {
      const current = await this.applications.findOne({ _id: applicationId, applicantSubjectId: context.subjectId }, session);
      if (!current) throw new NotFoundException("Your admission application was not found.");
      if (!["submitted", "under_review"].includes(current.status)) throw new ConflictException("Only a pending application can be withdrawn.");
      if (current.updatedAt.toISOString() !== input.expectedUpdatedAt) throw new ConflictException("The application changed; reload before withdrawing.");
      const now = new Date();
      const updatedAt = new Date(Math.max(now.getTime(), current.updatedAt.getTime() + 1));
      const result = await this.applications.updateOne({ _id: applicationId, applicantSubjectId: context.subjectId, status: current.status, updatedAt: current.updatedAt },
        { $set: { status: "withdrawn", withdrawnAt: now, withdrawalReason: input.reason.trim(), updatedAt } }, session);
      if (result.modifiedCount !== 1) throw new ConflictException("The application changed concurrently.");
      await this.outbox.append({ eventType: "admissions.application.withdrawn", schemaVersion: 1, aggregateType: "admission-application",
        aggregateId: applicationId, payload: { intakeId: current.intakeId, actorSubjectId: context.subjectId, reason: input.reason?.trim() || "Applicant withdrawal" } }, session);
      return this.applicationProjection({ ...current, status: "withdrawn", withdrawnAt: now, withdrawalReason: input.reason?.trim() || "Applicant withdrawal", updatedAt });
    });
  }

  private intakeProjection(item: AdmissionsIntakeDocument) {
    return {
      _id: item._id, programId: item.programId, code: item.code, name: item.name,
      opensAt: item.opensAt.toISOString(), closesAt: item.closesAt.toISOString(),
      minimumQualificationScore: item.minimumQualificationScore,
      acceptedQualificationCodes: [...item.acceptedQualificationCodes], status: item.status,
      createdAt: item.createdAt.toISOString(), updatedAt: item.updatedAt.toISOString()
    };
  }

  private applicationProjection(item: AdmissionApplicationDocument) {
    return {
      _id: item._id, intakeId: item.intakeId, programId: item.programId,
      applicantName: item.applicantName, contactEmail: item.contactEmail,
      qualificationCode: item.qualificationCode, qualificationScore: item.qualificationScore,
      eligibilityStatus: item.eligibilityStatus, eligibilityReasons: [...item.eligibilityReasons],
      status: item.status, submittedAt: item.submittedAt.toISOString(), updatedAt: item.updatedAt.toISOString(),
      ...(item.reviewStartedAt ? { reviewStartedAt: item.reviewStartedAt.toISOString() } : {}),
      ...(item.decidedAt ? { decidedAt: item.decidedAt.toISOString() } : {}),
      ...(item.decisionReason ? { decisionReason: item.decisionReason } : {}),
      ...(item.withdrawalReason ? { withdrawalReason: item.withdrawalReason } : {})
    };
  }
}
