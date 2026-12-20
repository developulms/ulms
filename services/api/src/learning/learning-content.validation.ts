import { BadRequestException } from "@nestjs/common";
import { CreateLearningContentInput, UpdateLearningContentInput } from "./learning-content.types";

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const URL = /^https:\/\//i;

function plainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value) &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}
function rejectUnknown(input: Record<string, unknown>, allowed: string[]) {
  if (Object.keys(input).some(key => !allowed.includes(key))) throw new BadRequestException("Unsupported learning content fields were supplied.");
}
function validateText(value: unknown, label: string, maximum: number) {
  if (typeof value !== "string" || value.trim().length === 0 || value.length > maximum || value !== value.trim()) {
    throw new BadRequestException(label + " must be non-empty, trimmed text within the allowed length.");
  }
}
function validateUrl(value: unknown) {
  if (value === undefined) return;
  if (typeof value !== "string" || value.length > 2048 || !URL.test(value) || /[\r\n]/.test(value)) {
    throw new BadRequestException("Resource URLs must use HTTPS.");
  }
}
function validateDate(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) ||
      !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) {
    throw new BadRequestException("A canonical expectedUpdatedAt timestamp is required.");
  }
}
export function validateCreateLearningContent(input: CreateLearningContentInput) {
  if (!plainObject(input)) throw new BadRequestException("A learning content object is required.");
  rejectUnknown(input, ["courseOfferingId", "contentType", "title", "body", "resourceUrl"]);
  if (typeof input.courseOfferingId !== "string" || !ID.test(input.courseOfferingId)) throw new BadRequestException("A valid course offering identifier is required.");
  if (!["document", "link", "video", "file"].includes(input.contentType)) throw new BadRequestException("Unsupported learning content type.");
  validateText(input.title, "Title", 200);
  validateText(input.body, "Content body", 20000);
  validateUrl(input.resourceUrl);
  if (input.contentType === "link" && !input.resourceUrl) throw new BadRequestException("Link content requires an HTTPS resource URL.");
}
export function validateUpdateLearningContent(input: UpdateLearningContentInput) {
  if (!plainObject(input)) throw new BadRequestException("A learning content update object is required.");
  rejectUnknown(input, ["title", "body", "resourceUrl", "expectedUpdatedAt"]);
  validateDate(input.expectedUpdatedAt);
  if (input.title !== undefined) validateText(input.title, "Title", 200);
  if (input.body !== undefined) validateText(input.body, "Content body", 20000);
  validateUrl(input.resourceUrl);
  if (input.title === undefined && input.body === undefined && input.resourceUrl === undefined) throw new BadRequestException("At least one content field must be updated.");
}
