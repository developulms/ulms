import { BadRequestException } from "@nestjs/common";
import { CreateLearningGradebookSchemeInput, GradeLearningSubmissionInput } from "./learning-gradebook.types";

function exactRecord(input: unknown, keys: string[]): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new BadRequestException("A valid gradebook payload is required.");
  }

  try {
    const prototype = Object.getPrototypeOf(input);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new BadRequestException("A valid gradebook payload is required.");
    }

    const ownKeys = Reflect.ownKeys(input);
    if (ownKeys.some(key => typeof key !== "string")) {
      throw new BadRequestException("Gradebook payload contains unsupported symbol fields.");
    }
    const actual = (ownKeys as string[]).sort();
    const expected = [...keys].sort();
    if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
      throw new BadRequestException("Gradebook payload contains missing or unsupported fields.");
    }

    const descriptors = Object.getOwnPropertyDescriptors(input);
    const value: Record<string, unknown> = Object.create(null);
    for (const key of expected) {
      const descriptor = descriptors[key];
      if (!descriptor || !descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
          descriptor.get !== undefined || descriptor.set !== undefined) {
        throw new BadRequestException("Gradebook payload fields must be enumerable data properties.");
      }
      value[key] = descriptor.value;
    }
    return value;
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw new BadRequestException("Gradebook payload could not be safely inspected.");
  }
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
