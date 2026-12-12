export const INSTITUTIONAL_RESOURCE_TYPES: readonly [
  "student", "enrollment", "staff", "course_offering",
  "academic_program", "organization", "department", "faculty"
];
export type InstitutionalResourceType = typeof INSTITUTIONAL_RESOURCE_TYPES[number];
export interface InstitutionalResourcePayload {
  resourceType: InstitutionalResourceType;
  resourceId: string;
  displayName: string;
  parentResourceType?: InstitutionalResourceType;
  parentResourceId?: string;
}
export function isInstitutionalResource(value: unknown): boolean;
export function isInstitutionalResourceList(value: unknown): boolean;
export function buildInstitutionalResourcePayload(input: unknown): InstitutionalResourcePayload;
