import { BadRequestException } from "@nestjs/common";
import { SetNoticeAudienceInput } from "./audiences.types";

function record(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      (Object.getPrototypeOf(input) !== Object.prototype && Object.getPrototypeOf(input) !== null)) {
    throw new BadRequestException("A notice audience payload is required.");
  }
  return input as Record<string, unknown>;
}

function exactKeys(input: Record<string, unknown>, expected: string[]) {
  const keys = Object.keys(input).sort();
  const allowed = [...expected].sort();
  if (keys.length !== allowed.length || keys.some((key, index) => key !== allowed[index])) {
    throw new BadRequestException("Audience payload contains missing or unsupported fields.");
  }
}

function identifiers(value: unknown, label: string, pattern: RegExp): string[] {
  if (!Array.isArray(value) || value.length > 200 ||
      value.some(item => typeof item !== "string" || item !== item.trim() || !pattern.test(item))) {
    throw new BadRequestException(label + " must contain at most 200 valid, trimmed identifiers.");
  }
  const unique = [...new Set(value as string[])];
  if (unique.length !== value.length) throw new BadRequestException(label + " must not contain duplicates.");
  return unique;
}

export function validateSetNoticeAudience(input: unknown): asserts input is SetNoticeAudienceInput {
  const value = record(input);
  exactKeys(value, ["matchMode", "roleCodes", "cohortIds", "userIds", "expectedUpdatedAt"]);
  if (value.matchMode !== "any" && value.matchMode !== "all") {
    throw new BadRequestException("matchMode must be any or all.");
  }
  const roles = identifiers(value.roleCodes, "roleCodes", /^[a-z][a-z0-9._:-]{1,63}$/);
  const cohorts = identifiers(value.cohortIds, "cohortIds", /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/);
  const users = identifiers(value.userIds, "userIds", /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/);
  if (roles.length + cohorts.length + users.length === 0) {
    throw new BadRequestException("At least one role, cohort or user target is required; broad tenant-wide targeting is not permitted.");
  }
  if (value.expectedUpdatedAt !== null) {
    if (typeof value.expectedUpdatedAt !== "string") {
      throw new BadRequestException("expectedUpdatedAt must be null for creation or a canonical ISO timestamp for replacement.");
    }
    const parsed = new Date(value.expectedUpdatedAt);
    if (!Number.isFinite(parsed.getTime()) || parsed.toISOString() !== value.expectedUpdatedAt) {
      throw new BadRequestException("expectedUpdatedAt must be a canonical ISO timestamp.");
    }
  }
}
