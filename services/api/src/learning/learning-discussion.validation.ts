import { BadRequestException } from "@nestjs/common";
import {
  CreateLearningDiscussionPostInput,
  CreateLearningDiscussionThreadInput,
  ModerateLearningDiscussionPostInput,
  UpdateLearningDiscussionThreadInput
} from "./learning-discussion.types";

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
function plainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value) &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}
function expectedDate(value: unknown): void {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) ||
      !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) {
    throw new BadRequestException("expectedUpdatedAt must be a canonical UTC timestamp.");
  }
}
function allowedFields(input: Record<string, unknown>, fields: readonly string[]): void {
  if (Reflect.ownKeys(input).some(key => typeof key !== "string" || !fields.includes(key))) {
    throw new BadRequestException("Unsupported discussion fields were supplied.");
  }
}
export function validateCreateDiscussionThread(input: CreateLearningDiscussionThreadInput): void {
  if (!plainObject(input)) throw new BadRequestException("A discussion thread object is required.");
  allowedFields(input, ["courseOfferingId", "title"]);
  if (typeof input.courseOfferingId !== "string" || !ID.test(input.courseOfferingId)) {
    throw new BadRequestException("A valid course offering identifier is required.");
  }
  if (typeof input.title !== "string" || input.title !== input.title.trim() ||
      input.title.length < 5 || input.title.length > 200) {
    throw new BadRequestException("Discussion title must be trimmed text from 5 to 200 characters.");
  }
}
export function validateCreateDiscussionPost(input: CreateLearningDiscussionPostInput): void {
  if (!plainObject(input)) throw new BadRequestException("A discussion post object is required.");
  allowedFields(input, ["body"]);
  if (typeof input.body !== "string" || input.body !== input.body.trim() ||
      input.body.length < 1 || input.body.length > 5000) {
    throw new BadRequestException("Discussion post must be trimmed text up to 5,000 characters.");
  }
}
export function validateModerateDiscussionPost(input: ModerateLearningDiscussionPostInput): void {
  if (!plainObject(input)) throw new BadRequestException("A post moderation object is required.");
  allowedFields(input, ["status", "reason", "expectedUpdatedAt"]);
  if (input.status !== "visible" && input.status !== "hidden") {
    throw new BadRequestException("A supported moderation status is required.");
  }
  if (typeof input.reason !== "string" || input.reason !== input.reason.trim() ||
      input.reason.length < 5 || input.reason.length > 500) {
    throw new BadRequestException("A moderation reason must be trimmed text from 5 to 500 characters.");
  }
  expectedDate(input.expectedUpdatedAt);
}
export function validateUpdateDiscussionThread(input: UpdateLearningDiscussionThreadInput): void {
  if (!plainObject(input)) throw new BadRequestException("A discussion thread update object is required.");
  allowedFields(input, ["status", "expectedUpdatedAt"]);
  if (input.status !== "locked" && input.status !== "archived") {
    throw new BadRequestException("A thread can only be locked or archived through this operation.");
  }
  expectedDate(input.expectedUpdatedAt);
}
