import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { MongoService } from "../database/mongo.service";
import { AuthorizationService } from "../authorization/authorization.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { LearningAssignmentDocument, LearningSubmissionDocument } from "./learning.types";
import {
  CreateLearningGradebookSchemeInput, GradeLearningSubmissionInput,
  LearningAssignmentGradebookScheme, LearningAssignmentGradeEntry
} from "./learning-gradebook.types";
import { validateCreateLearningGradebookScheme, validateGradeLearningSubmission } from "./learning-gradebook.validation";

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

@Injectable()
export class LearningGradebookService {
  constructor(
    private readonly mongo: MongoService,
    private readonly tenant: TenantContextService,
    private readonly authorization: AuthorizationService,
    private readonly outbox: OutboxWriter,
    private readonly collections: TenantMongoCollectionFactory
  ) {}

  private get assignments() {
    return this.collections.forCollection<LearningAssignmentDocument>("learning_assignments");
  }
  private get submissions() {
    return this.collections.forCollection<LearningSubmissionDocument>("learning_submissions");
  }
  private get schemes() {
    return this.collections.forCollection<LearningAssignmentGradebookScheme>("learning_assignment_gradebook_schemes");
  }
  private get grades() {
    return this.collections.forCollection<LearningAssignmentGradeEntry>("learning_assignment_gradebook_entries");
  }

  private assertAssignment(assignment: LearningAssignmentDocument, permission: string) {
    const context = this.tenant.require();
    this.authorization.assertCurrentAllowed(
      { type: "learning-assignment", id: assignment._id, tenantId: context.tenantId, attributes: { status: assignment.status } },
      permission,
      { requiredPermissions: [permission] }
    );
    if (assignment.createdBy !== context.subjectId) {
      throw new ForbiddenException("Only the assignment creator may manage or view its gradebook.");
    }
    return context;
  }

  private assertId(value: string, label: string) {
    if (typeof value !== "string" || !IDENTIFIER.test(value)) {
      throw new BadRequestException("A valid " + label + " is required.");
    }
  }

  async get(assignmentId: string) {
    this.assertId(assignmentId, "assignment identifier");
    const assignment = await this.assignments.findOne({ _id: assignmentId });
    if (!assignment) throw new NotFoundException("Learning assignment was not found.");
    this.assertAssignment(assignment, "learning.gradebook.read");
    const [scheme, submissions] = await Promise.all([
      this.schemes.findOne({ assignmentId }),
      this.submissions.find({ assignmentId }).sort({ createdAt: 1, _id: 1 }).limit(200).toArray()
    ]);
    const grades = await this.grades.find({ assignmentId }).limit(200).toArray();
    const bySubmission = new Map(grades.map(grade => [grade.submissionId, grade] as const));
    const items = submissions.map(submission => ({
      submissionId: submission._id,
      studentResourceId: submission.studentResourceId,
      responseText: submission.responseText,
      submissionStatus: submission.status,
      attempt: submission.attempt,
      submittedAt: submission.createdAt,
      updatedAt: submission.updatedAt,
      grade: bySubmission.get(submission._id) ? this.gradeProjection(bySubmission.get(submission._id)!) : null
    }));
    const graded = grades.length;
    const averagePercentage = graded
      ? Math.round((grades.reduce((sum, grade) => sum + grade.percentage, 0) / graded) * 100) / 100
      : null;
    return {
      assignment: { _id: assignment._id, title: assignment.title, courseOfferingId: assignment.courseOfferingId, status: assignment.status },
      scheme: scheme ? this.schemeProjection(scheme) : null,
      items,
      summary: {
        submissions: submissions.length,
        graded,
        awaitingGrade: submissions.filter(item => item.status === "submitted" && !bySubmission.has(item._id)).length,
        averagePercentage
      },
      limit: 200
    };
  }

  async createScheme(assignmentId: string, input: CreateLearningGradebookSchemeInput) {
    this.assertId(assignmentId, "assignment identifier");
    validateCreateLearningGradebookScheme(input);
    return this.mongo.withTransaction(async session => {
      const assignment = await this.assignments.findOne({ _id: assignmentId }, session);
      if (!assignment) throw new NotFoundException("Learning assignment was not found.");
      const context = this.assertAssignment(assignment, "learning.gradebook.manage");
      const existing = await this.schemes.findOne({ assignmentId }, session);
      if (existing) throw new ConflictException("A grading scheme already exists; scoring rules are immutable after setup.");
      const submissions = await this.submissions.find({ assignmentId }, session).limit(1).toArray();
      if (submissions.length) throw new ConflictException("Configure the grading scheme before the first student submission.");
      const now = new Date();
      const scheme: LearningAssignmentGradebookScheme = {
        _id: randomUUID(), tenantId: context.tenantId, assignmentId,
        courseOfferingId: assignment.courseOfferingId, maximumPoints: input.maximumPoints,
        passPercentage: input.passPercentage, createdBy: context.subjectId, createdAt: now, updatedAt: now
      };
      try {
        await this.schemes.insertOne(scheme, session);
      } catch (error) {
        if (error && typeof error === "object" && "code" in error && error.code === 11000) {
          throw new ConflictException("A grading scheme was configured concurrently; reload the gradebook.");
        }
        throw error;
      }
      await this.outbox.append({
        eventType: "learning.gradebook.scheme.created", schemaVersion: 1,
        aggregateType: "learning-assignment", aggregateId: assignmentId,
        payload: { maximumPoints: scheme.maximumPoints, passPercentage: scheme.passPercentage, actorSubjectId: context.subjectId }
      }, session);
      return this.schemeProjection(scheme);
    });
  }

  async grade(assignmentId: string, submissionId: string, input: GradeLearningSubmissionInput) {
    this.assertId(assignmentId, "assignment identifier");
    this.assertId(submissionId, "submission identifier");
    validateGradeLearningSubmission(input);
    return this.mongo.withTransaction(async session => {
      const assignment = await this.assignments.findOne({ _id: assignmentId }, session);
      if (!assignment) throw new NotFoundException("Learning assignment was not found.");
      const context = this.assertAssignment(assignment, "learning.gradebook.grade");
      if (assignment.status === "draft") throw new ConflictException("Draft assignments cannot be graded.");
      const submission = await this.submissions.findOne({ _id: submissionId, assignmentId }, session);
      if (!submission) throw new NotFoundException("Submission was not found for this assignment.");
      if (submission.status !== "submitted") throw new ConflictException("Only a final submitted response can be graded.");
      if (submission.updatedAt.toISOString() !== input.expectedUpdatedAt) {
        throw new ConflictException("The submission changed; reload before grading.");
      }
      const scheme = await this.schemes.findOne({ assignmentId }, session);
      if (!scheme) throw new ConflictException("Configure the assignment grading scheme before grading submissions.");
      if (input.score > scheme.maximumPoints) throw new BadRequestException("Score cannot exceed the configured maximum points.");
      const existing = await this.grades.findOne({ submissionId }, session);
      if (existing) throw new ConflictException("A grade already exists; grades are immutable in this workflow.");
      const now = new Date();
      const percentage = Math.round((input.score / scheme.maximumPoints) * 10000) / 100;
      const grade: LearningAssignmentGradeEntry = {
        _id: randomUUID(), tenantId: context.tenantId, assignmentId, submissionId,
        courseOfferingId: assignment.courseOfferingId, studentResourceId: submission.studentResourceId,
        score: input.score, maximumPoints: scheme.maximumPoints, percentage,
        outcome: percentage >= scheme.passPercentage ? "pass" : "not_pass",
        feedback: input.feedback.trim(), gradedBy: context.subjectId, gradedAt: now, createdAt: now
      };
      try {
        await this.grades.insertOne(grade, session);
      } catch (error) {
        if (error && typeof error === "object" && "code" in error && error.code === 11000) {
          throw new ConflictException("The submission was graded concurrently; reload the gradebook.");
        }
        throw error;
      }
      await this.outbox.append({
        eventType: "learning.gradebook.submission.graded", schemaVersion: 1,
        aggregateType: "learning-assignment", aggregateId: assignmentId,
        payload: { submissionId, studentResourceId: submission.studentResourceId, outcome: grade.outcome, percentage, actorSubjectId: context.subjectId }
      }, session);
      return this.gradeProjection(grade);
    });
  }

  private schemeProjection(value: LearningAssignmentGradebookScheme) {
    return {
      _id: value._id, assignmentId: value.assignmentId, courseOfferingId: value.courseOfferingId,
      maximumPoints: value.maximumPoints, passPercentage: value.passPercentage,
      createdAt: value.createdAt.toISOString(), updatedAt: value.updatedAt.toISOString()
    };
  }

  private gradeProjection(value: LearningAssignmentGradeEntry) {
    return {
      _id: value._id, submissionId: value.submissionId, studentResourceId: value.studentResourceId,
      score: value.score, maximumPoints: value.maximumPoints, percentage: value.percentage,
      outcome: value.outcome, feedback: value.feedback, gradedBy: value.gradedBy,
      gradedAt: value.gradedAt.toISOString()
    };
  }
}
