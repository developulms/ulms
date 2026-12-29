import { BadRequestException } from "@nestjs/common";
import { CreateLearningActivityInput } from "./learning-activity.types";
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
function plainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value) &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}
function date(value: unknown, label: string): Date | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) ||
      !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) {
    throw new BadRequestException(label + " must be a canonical UTC timestamp.");
  }
  return new Date(value);
}
export function validateCreateLearningActivity(input: CreateLearningActivityInput) {
  if (!plainObject(input)) throw new BadRequestException("A learning activity object is required.");
  const allowed = ["courseOfferingId", "activityType", "title", "instructions", "contentId", "assignmentId", "completionMode", "opensAt", "closesAt"];
  if (Object.keys(input).some(key => !allowed.includes(key))) throw new BadRequestException("Unsupported learning activity fields were supplied.");
  if (typeof input.courseOfferingId !== "string" || !ID.test(input.courseOfferingId)) throw new BadRequestException("A valid course offering identifier is required.");
  if (!["reading", "resource", "video", "task"].includes(input.activityType)) throw new BadRequestException("Unsupported learning activity type.");
  if (typeof input.title !== "string" || input.title.trim().length === 0 || input.title !== input.title.trim() || input.title.length > 200) throw new BadRequestException("Activity title must be trimmed text up to 200 characters.");
  if (typeof input.instructions !== "string" || input.instructions.trim().length === 0 || input.instructions !== input.instructions.trim() || input.instructions.length > 10000) throw new BadRequestException("Activity instructions must be trimmed text up to 10,000 characters.");
  if (input.contentId !== undefined && (typeof input.contentId !== "string" || !ID.test(input.contentId))) throw new BadRequestException("A valid content identifier is required.");
  if (input.assignmentId !== undefined && (typeof input.assignmentId !== "string" || !ID.test(input.assignmentId))) throw new BadRequestException("A valid assignment identifier is required.");
  if (!["acknowledge", "submission", "none"].includes(input.completionMode)) throw new BadRequestException("Unsupported completion mode.");
  if (input.completionMode === "submission" && !input.assignmentId) throw new BadRequestException("Submission completion requires a linked assignment.");
  if (input.completionMode !== "submission" && input.assignmentId) throw new BadRequestException("An assignment link requires submission completion mode.");
  if (input.contentId && input.assignmentId) throw new BadRequestException("An activity cannot link both content and an assignment.");
  if (input.activityType === "task" && input.completionMode !== "submission") throw new BadRequestException("Task activities must use assignment submission completion.");
  if (input.activityType !== "task" && input.completionMode === "submission") throw new BadRequestException("Only task activities may use assignment submission completion.");
  const opensAt = date(input.opensAt, "opensAt"), closesAt = date(input.closesAt, "closesAt");
  if (opensAt && closesAt && closesAt <= opensAt) throw new BadRequestException("Activity close time must be after its open time.");
  return { opensAt, closesAt };
}
