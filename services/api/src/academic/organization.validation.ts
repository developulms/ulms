import { BadRequestException } from "@nestjs/common";
import { AcademicOrganizationType, CreateAcademicOrganizationInput } from "./organization.types";

export function validateOrganizationInput(input: CreateAcademicOrganizationInput): void {
  if (!input || typeof input !== "object") {
    throw new BadRequestException("An academic organization payload is required.");
  }
  if (typeof input.code !== "string" || !/^[A-Z0-9_-]{2,32}$/.test(input.code)) {
    throw new BadRequestException("Organization code must contain 2–32 uppercase letters, numbers, underscores or hyphens.");
  }
  if (typeof input.name !== "string" || input.name.trim().length < 2 || input.name.trim().length > 120) {
    throw new BadRequestException("Organization name must contain 2–120 characters.");
  }
  const allowed: readonly AcademicOrganizationType[] = ["campus", "faculty", "school", "department"];
  if (!allowed.includes(input.type)) {
    throw new BadRequestException("Unsupported academic organization type.");
  }
  if (input.parentId !== undefined && input.parentId !== null &&
      (typeof input.parentId !== "string" || input.parentId.trim().length === 0 || input.parentId.length > 128)) {
    throw new BadRequestException("parentId must be a valid organization identifier.");
  }
  if (input.type === "campus" && input.parentId) {
    throw new BadRequestException("A campus must be a root organization within its university tenant.");
  }
  if (input.type === "department" && !input.parentId) {
    throw new BadRequestException("A department must belong to a faculty or school.");
  }
}
