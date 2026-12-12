import { BadRequestException } from "@nestjs/common";
import { CreateCurriculumInput, CurriculumLifecycleInput, CurriculumRequirementType, RetireCurriculumInput } from "./curriculum.types";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

function canonicalDate(value: unknown, label: string): asserts value is string {
  if (typeof value !== "string" || !ISO_DATE.test(value)) throw new BadRequestException(label + " must be a YYYY-MM-DD date.");
  const date = new Date(value + "T00:00:00.000Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new BadRequestException(label + " must be a real calendar date.");
  }
}

function expectedTimestamp(value: unknown): asserts value is string {
  if (typeof value !== "string") throw new BadRequestException("expectedUpdatedAt is required.");
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString() !== value) {
    throw new BadRequestException("expectedUpdatedAt must be the canonical timestamp from the latest curriculum version.");
  }
}

export function validateCreateCurriculum(input: unknown): asserts input is CreateCurriculumInput {
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      (Object.getPrototypeOf(input) !== Object.prototype && Object.getPrototypeOf(input) !== null)) {
    throw new BadRequestException("A curriculum version payload is required.");
  }
  const allowed = ["title", "description", "effectiveFrom", "effectiveTo", "requirements"];
  if (Reflect.ownKeys(input).some(key => typeof key !== "string" || !allowed.includes(key))) {
    throw new BadRequestException("The curriculum payload contains unsupported properties.");
  }
  const value = input as Record<string, unknown>;
  if (typeof value.title !== "string" || value.title.trim().length < 2 || value.title.trim().length > 160) {
    throw new BadRequestException("Curriculum title must contain 2–160 characters.");
  }
  if (value.description !== undefined && (typeof value.description !== "string" || value.description.length > 2000)) {
    throw new BadRequestException("Curriculum description must not exceed 2000 characters.");
  }
  canonicalDate(value.effectiveFrom, "effectiveFrom");
  if (value.effectiveTo !== undefined && value.effectiveTo !== null) {
    canonicalDate(value.effectiveTo, "effectiveTo");
    if (String(value.effectiveTo) < String(value.effectiveFrom)) {
      throw new BadRequestException("effectiveTo must not precede effectiveFrom.");
    }
  }
  if (!Array.isArray(value.requirements) || value.requirements.length < 1 || value.requirements.length > 500) {
    throw new BadRequestException("A curriculum must contain between 1 and 500 course requirements.");
  }
  const seen = new Set<string>();
  for (const raw of value.requirements) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new BadRequestException("Each curriculum requirement must be an object.");
    const item = raw as Record<string, unknown>;
    if (Reflect.ownKeys(item).some(key => typeof key !== "string" || !["courseId", "requirementType", "credits", "groupCode"].includes(key))) {
      throw new BadRequestException("A curriculum requirement contains unsupported properties.");
    }
    if (typeof item.courseId !== "string" || !IDENTIFIER.test(item.courseId) || seen.has(item.courseId)) {
      throw new BadRequestException("Each course must appear once with a valid unique course identifier.");
    }
    seen.add(item.courseId);
    const types: readonly CurriculumRequirementType[] = ["required", "elective"];
    if (!types.includes(item.requirementType as CurriculumRequirementType)) throw new BadRequestException("Requirement type must be required or elective.");
    if (typeof item.credits !== "number" || !Number.isFinite(item.credits) || item.credits <= 0 || item.credits > 60) {
      throw new BadRequestException("Each requirement must have between 0 and 60 credits.");
    }
    if (item.groupCode !== undefined && (typeof item.groupCode !== "string" || !/^[A-Z0-9_-]{2,32}$/.test(item.groupCode))) {
      throw new BadRequestException("Elective group codes must contain 2–32 uppercase letters, numbers, underscores or hyphens.");
    }
    if (item.requirementType === "required" && item.groupCode !== undefined) {
      throw new BadRequestException("Only elective requirements may have an elective group code.");
    }
    if (item.requirementType === "elective" && item.groupCode === undefined) {
      throw new BadRequestException("Every elective requirement must belong to a named elective group.");
    }
  }
}

export function validateUpdateCurriculum(input: unknown): asserts input is CreateCurriculumInput & { expectedUpdatedAt: string } {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new BadRequestException("A curriculum update payload is required.");
  const value = input as Record<string, unknown>;
  const allowed = ["title", "description", "effectiveFrom", "effectiveTo", "requirements", "expectedUpdatedAt"];
  if (Reflect.ownKeys(value).some(key => typeof key !== "string" || !allowed.includes(key)) ||
      !Object.prototype.hasOwnProperty.call(value, "expectedUpdatedAt")) {
    throw new BadRequestException("The curriculum update contains unsupported properties or is missing expectedUpdatedAt.");
  }
  const { expectedUpdatedAt, ...content } = value;
  validateCreateCurriculum(content);
  expectedTimestamp(expectedUpdatedAt);
}

export function validateCurriculumLifecycle(input: unknown, withReason = false): asserts input is CurriculumLifecycleInput | RetireCurriculumInput {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new BadRequestException("A curriculum lifecycle payload is required.");
  const value = input as Record<string, unknown>;
  const keys = withReason ? ["expectedUpdatedAt", "reason"] : ["expectedUpdatedAt"];
  if (Reflect.ownKeys(value).length !== keys.length || Reflect.ownKeys(value).some(key => typeof key !== "string" || !keys.includes(key))) {
    throw new BadRequestException("The curriculum lifecycle payload contains unsupported properties.");
  }
  expectedTimestamp(value.expectedUpdatedAt);
  if (withReason && (typeof value.reason !== "string" || value.reason.trim().length < 5 || value.reason.trim().length > 500)) {
    throw new BadRequestException("A curriculum retirement reason of 5–500 characters is required.");
  }
}
