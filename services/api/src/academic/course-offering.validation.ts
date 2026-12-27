import { BadRequestException } from "@nestjs/common";
import { types as utilTypes } from "node:util";
import {
  ArchiveAcademicCourseInput,
  CreateAcademicCourseInput,
  CreateCourseOfferingInput,
  CourseLifecycleInput,
  CourseOfferingLifecycleInput,
  UpdateAcademicCourseInput,
  UpdateCourseOfferingInput
} from "./course-offering.types";

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const CODE = /^[A-Z0-9][A-Z0-9_-]{1,63}$/;
const TERM_CODE = /^[A-Z0-9_-]{1,24}$/;

/**
 * Snapshot request objects using own data descriptors only. Never invoke
 * getters or Proxy traps while validating an untrusted HTTP payload.
 */
function dataRecord(input: unknown, label: string): Record<string, unknown> {
  if (typeof input !== "object" || input === null || utilTypes.isProxy(input) || Array.isArray(input)) {
    throw new BadRequestException(label + " must be a plain data object.");
  }
  try {
    const prototype = Object.getPrototypeOf(input);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new BadRequestException(label + " must be a plain data object.");
    }
    const keys = Reflect.ownKeys(input);
    const descriptors = Object.getOwnPropertyDescriptors(input);
    const snapshot: Record<string, unknown> = Object.create(null);
    for (const key of keys) {
      if (typeof key !== "string") throw new BadRequestException(label + " contains unsupported properties.");
      const descriptor = descriptors[key];
      if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) {
        throw new BadRequestException(label + " must contain only enumerable own data properties.");
      }
      snapshot[key] = descriptor.value;
    }
    return snapshot;
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw new BadRequestException(label + " could not be safely inspected.");
  }
}

function exactObject(input: unknown, keys: readonly string[], label: string): Record<string, unknown> {
  const snapshot = dataRecord(input, label);
  const ownKeys = Object.keys(snapshot);
  if (ownKeys.length !== keys.length || ownKeys.some(key => !keys.includes(key))) {
    throw new BadRequestException(label + " contains missing or unsupported properties.");
  }
  return snapshot;
}

function expectedTimestamp(value: unknown): string {
  if (typeof value !== "string") throw new BadRequestException("expectedUpdatedAt must be a canonical ISO timestamp.");
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()) || date.toISOString() !== value) {
    throw new BadRequestException("expectedUpdatedAt must be a canonical ISO timestamp.");
  }
  return value;
}

function courseFields(input: unknown, includeExpected: boolean): void {
  const value = dataRecord(input, "Academic course payload");
  const required = ["code", "title", "credits", ...(includeExpected ? ["expectedUpdatedAt"] : [])];
  const allowed = [...required, "description", "departmentId"];
  const keys = Object.keys(value);
  if (required.some(key => !Object.prototype.hasOwnProperty.call(value, key)) ||
      keys.some(key => !allowed.includes(key))) {
    throw new BadRequestException("Academic course payload contains missing or unsupported properties.");
  }
  if (typeof value.code !== "string" || !CODE.test(value.code)) {
    throw new BadRequestException("Course code must be 2–64 uppercase letters, numbers, underscores or hyphens.");
  }
  if (typeof value.title !== "string" || value.title.trim().length < 2 || value.title.trim().length > 200) {
    throw new BadRequestException("Course title must contain 2–200 characters.");
  }
  if (typeof value.credits !== "number" || !Number.isFinite(value.credits) || value.credits <= 0 || value.credits > 60) {
    throw new BadRequestException("Course credits must be greater than 0 and no more than 60.");
  }
  if (value.description !== undefined && (typeof value.description !== "string" || value.description.length > 2000)) {
    throw new BadRequestException("Course description must not exceed 2000 characters.");
  }
  if (value.departmentId !== undefined && (typeof value.departmentId !== "string" || !IDENTIFIER.test(value.departmentId))) {
    throw new BadRequestException("departmentId must be a valid academic organization identifier.");
  }
  if (includeExpected) expectedTimestamp(value.expectedUpdatedAt);
}

export function validateCreateAcademicCourse(input: unknown): asserts input is CreateAcademicCourseInput {
  courseFields(input, false);
}
export function validateUpdateAcademicCourse(input: unknown): asserts input is UpdateAcademicCourseInput {
  courseFields(input, true);
}
export function validateCourseLifecycle(input: unknown): asserts input is CourseLifecycleInput {
  const value = exactObject(input, ["expectedUpdatedAt"], "Course lifecycle payload");
  expectedTimestamp(value.expectedUpdatedAt);
}
export function validateArchiveAcademicCourse(input: unknown): asserts input is ArchiveAcademicCourseInput {
  const value = exactObject(input, ["expectedUpdatedAt", "reason"], "Course archive payload");
  expectedTimestamp(value.expectedUpdatedAt);
  if (typeof value.reason !== "string" || value.reason.trim().length < 5 || value.reason.length > 500) {
    throw new BadRequestException("Course archive reason must contain 5–500 characters.");
  }
}
export function validateCreateCourseOffering(input: unknown): asserts input is CreateCourseOfferingInput {
  const value = dataRecord(input, "Course offering payload");
  const required = ["code", "courseId", "calendarId", "termCode", "organizationId"];
  const keys = Object.keys(value);
  if (required.some(key => !Object.prototype.hasOwnProperty.call(value, key)) ||
      keys.some(key => ![...required, "maxEnrollment"].includes(key))) {
    throw new BadRequestException("Course offering payload contains missing or unsupported properties.");
  }
  if (value.maxEnrollment !== undefined && value.maxEnrollment !== null &&
      (!Number.isSafeInteger(value.maxEnrollment) || (value.maxEnrollment as number) < 1 || (value.maxEnrollment as number) > 100000)) {
    throw new BadRequestException("maxEnrollment must be null (unlimited) or a whole number between 1 and 100000.");
  }
  if (typeof value.code !== "string" || !CODE.test(value.code)) {
    throw new BadRequestException("Offering code must be 2–64 uppercase letters, numbers, underscores or hyphens.");
  }
  for (const key of ["courseId", "calendarId", "organizationId"]) {
    if (typeof value[key] !== "string" || !IDENTIFIER.test(value[key] as string)) {
      throw new BadRequestException(key + " must be a valid tenant resource identifier.");
    }
  }
  if (typeof value.termCode !== "string" || !TERM_CODE.test(value.termCode)) {
    throw new BadRequestException("termCode must contain 1–24 uppercase letters, numbers, underscores or hyphens.");
  }
}
export function validateUpdateCourseOffering(input: unknown): asserts input is UpdateCourseOfferingInput {
  const value = dataRecord(input, "Course offering update payload");
  const required = ["code", "organizationId", "expectedUpdatedAt"];
  const keys = Object.keys(value);
  if (required.some(key => !Object.prototype.hasOwnProperty.call(value, key)) ||
      keys.some(key => ![...required, "maxEnrollment"].includes(key))) {
    throw new BadRequestException("Course offering update payload contains missing or unsupported properties.");
  }
  if (value.maxEnrollment !== undefined && value.maxEnrollment !== null &&
      (!Number.isSafeInteger(value.maxEnrollment) || (value.maxEnrollment as number) < 1 || (value.maxEnrollment as number) > 100000)) {
    throw new BadRequestException("maxEnrollment must be null (unlimited) or a whole number between 1 and 100000.");
  }
  if (typeof value.code !== "string" || !CODE.test(value.code)) {
    throw new BadRequestException("Offering code must be 2–64 uppercase letters, numbers, underscores or hyphens.");
  }
  if (typeof value.organizationId !== "string" || !IDENTIFIER.test(value.organizationId)) {
    throw new BadRequestException("organizationId must be a valid academic organization identifier.");
  }
  expectedTimestamp(value.expectedUpdatedAt);
}
export function validateCourseOfferingLifecycle(input: unknown, reasonRequired = false): asserts input is CourseOfferingLifecycleInput {
  const value = exactObject(input, reasonRequired ? ["expectedUpdatedAt", "reason"] : ["expectedUpdatedAt"], "Course offering lifecycle payload");
  expectedTimestamp(value.expectedUpdatedAt);
  if (reasonRequired && (typeof value.reason !== "string" || value.reason.trim().length < 5 || value.reason.length > 500)) {
    throw new BadRequestException("A course offering cancellation reason between 5 and 500 characters is required.");
  }
}
