import { BadRequestException } from "@nestjs/common";
import { CreateLearningGradebookSchemeInput, GradeLearningSubmissionInput } from "./learning-gradebook.types";

function exactRecord(input: unknown, keys: string[]): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      (Object.getPrototypeOf(input) !== Object.prototype && Object.getPrototypeOf(input) !== null)) {
    throw new BadRequestException("A valid gradebook payload is required.");
  }
  const value = input as Record<string, unknown>;
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    throw new BadRequestException("Gradebook payload contains missing or unsupported fields.");
  }
  return value;
}

function finiteRange(value: unknown, minimum: number, maximum: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= minimum && value <= maximum;
}

function canonicalTimestamp(value: unknown): asserts value is string {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) {
    throw new BadRequestException("expectedUpdatedAt must be a canonical ISO timestamp.");
  }
}

export function validateCreateLearningGradebookScheme(input: unknown): asserts input is CreateLearningGradebookSchemeInput {
  const value = exactRecord(input, ["maximumPoints", "passPercentage"]);
  if (!finiteRange(value.maximumPoints, 1, 100000) || !finiteRange(value.passPercentage, 0, 100)) {
    throw new BadRequestException("Maximum points must be 1–100,000 and pass percentage 0–100.");
  }
}

export function validateGradeLearningSubmission(input: unknown): asserts input is GradeLearningSubmissionInput {
  const value = exactRecord(input, ["score", "feedback", "expectedUpdatedAt"]);
  if (!finiteRange(value.score, 0, 100000) || typeof value.feedback !== "string" ||
      value.feedback.trim().length < 1 || value.feedback.length > 5000) {
    throw new BadRequestException("A non-negative score and feedback of 1–5,000 characters are required.");
  }
  canonicalTimestamp(value.expectedUpdatedAt);
}
