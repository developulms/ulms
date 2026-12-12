import { BadRequestException } from "@nestjs/common";
import {
  AcademicAwardLevel,
  ArchiveAcademicProgramInput,
  CreateAcademicCurriculumInput,
  CreateAcademicProgramInput,
  CurriculumLifecycleInput,
  RetireAcademicCurriculumInput,
  UpdateAcademicCurriculumInput,
  UpdateAcademicProgramInput
} from "./program-curriculum.types";

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const CODE = /^[A-Z0-9][A-Z0-9_-]{1,63}$/;
const AWARD_LEVELS: readonly AcademicAwardLevel[] = ["certificate", "diploma", "associate", "bachelor", "master", "doctorate", "other"];

function exactObject(input: unknown, keys: readonly string[], label: string): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      (Object.getPrototypeOf(input) !== Object.prototype && Object.getPrototypeOf(input) !== null)) {
    throw new BadRequestException(label + " must be a plain object.");
  }
  const ownKeys = Reflect.ownKeys(input);
  if (ownKeys.length !== keys.length || ownKeys.some(key => typeof key !== "string" || !keys.includes(key))) {
    throw new BadRequestException(label + " contains missing or unsupported properties.");
  }
  return input as Record<string, unknown>;
}

function expectedTimestamp(value: unknown): void {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value)) ||
      new Date(value).toISOString() !== value) {
    throw new BadRequestException("expectedUpdatedAt must be a canonical ISO timestamp.");
  }
}

function validateProgramFields(value: Record<string, unknown>): void {
  if (typeof value.code !== "string" || !CODE.test(value.code) ||
      typeof value.name !== "string" || value.name.trim().length < 2 || value.name.length > 160 ||
      typeof value.departmentId !== "string" || !IDENTIFIER.test(value.departmentId) ||
      typeof value.awardLevel !== "string" || !AWARD_LEVELS.includes(value.awardLevel as AcademicAwardLevel) ||
      typeof value.durationTerms !== "number" || !Number.isInteger(value.durationTerms) || value.durationTerms < 1 || value.durationTerms > 24) {
    throw new BadRequestException("Program code, name, department, award level and duration are invalid.");
  }
}

export function validateCreateAcademicProgram(input: unknown): asserts input is CreateAcademicProgramInput {
  const value = exactObject(input, ["code", "name", "departmentId", "awardLevel", "durationTerms"], "Academic program");
  validateProgramFields(value);
}

export function validateUpdateAcademicProgram(input: unknown): asserts input is UpdateAcademicProgramInput {
  const value = exactObject(input, ["code", "name", "departmentId", "awardLevel", "durationTerms", "expectedUpdatedAt"], "Academic program update");
  validateProgramFields(value);
  expectedTimestamp(value.expectedUpdatedAt);
}

function validateCurriculumFields(value: Record<string, unknown>): void {
  if (typeof value.name !== "string" || value.name.trim().length < 2 || value.name.length > 160 ||
      typeof value.calendarId !== "string" || !IDENTIFIER.test(value.calendarId) ||
      typeof value.termCode !== "string" || !/^[A-Z0-9_-]{1,24}$/.test(value.termCode) ||
      !Array.isArray(value.requirements) || value.requirements.length < 1 || value.requirements.length > 100) {
    throw new BadRequestException("Curriculum name, effective academic term and one to 100 course requirements are required.");
  }
  const courseIds = new Set<string>();
  for (const raw of value.requirements) {
    const item = exactObject(raw, ["courseId", "requirementType", "termSequence"], "Curriculum course requirement");
    if (typeof item.courseId !== "string" || !IDENTIFIER.test(item.courseId) || courseIds.has(item.courseId) ||
        !["required", "elective"].includes(String(item.requirementType)) ||
        typeof item.termSequence !== "number" || !Number.isInteger(item.termSequence) || item.termSequence < 1 || item.termSequence > 24) {
      throw new BadRequestException("Curriculum requirements must use unique active course IDs, a supported requirement type and a valid term sequence.");
    }
    courseIds.add(item.courseId);
  }
}

export function validateCreateAcademicCurriculum(input: unknown): asserts input is CreateAcademicCurriculumInput {
  validateCurriculumFields(exactObject(input, ["name", "calendarId", "termCode", "requirements"], "Academic curriculum"));
}

export function validateUpdateAcademicCurriculum(input: unknown): asserts input is UpdateAcademicCurriculumInput {
  const value = exactObject(input, ["name", "calendarId", "termCode", "requirements", "expectedUpdatedAt"], "Academic curriculum update");
  validateCurriculumFields(value);
  expectedTimestamp(value.expectedUpdatedAt);
}

export function validateProgramLifecycle(input: unknown): asserts input is CurriculumLifecycleInput {
  const value = exactObject(input, ["expectedUpdatedAt"], "Program lifecycle");
  expectedTimestamp(value.expectedUpdatedAt);
}

export function validateArchiveAcademicProgram(input: unknown): asserts input is ArchiveAcademicProgramInput {
  const value = exactObject(input, ["expectedUpdatedAt", "reason"], "Program archive");
  expectedTimestamp(value.expectedUpdatedAt);
  if (typeof value.reason !== "string" || value.reason.trim().length < 5 || value.reason.length > 500) {
    throw new BadRequestException("A program archive reason between 5 and 500 characters is required.");
  }
}

export function validateCurriculumLifecycle(input: unknown): asserts input is CurriculumLifecycleInput {
  const value = exactObject(input, ["expectedUpdatedAt"], "Curriculum lifecycle");
  expectedTimestamp(value.expectedUpdatedAt);
}

export function validateRetireAcademicCurriculum(input: unknown): asserts input is RetireAcademicCurriculumInput {
  const value = exactObject(input, ["expectedUpdatedAt", "reason"], "Curriculum retirement");
  expectedTimestamp(value.expectedUpdatedAt);
  if (typeof value.reason !== "string" || value.reason.trim().length < 5 || value.reason.length > 500) {
    throw new BadRequestException("A curriculum retirement reason between 5 and 500 characters is required.");
  }
}
