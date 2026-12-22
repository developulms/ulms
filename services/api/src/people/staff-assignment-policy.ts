import { BadRequestException } from "@nestjs/common";
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/;
function isRecord(value: unknown): value is Record<string, unknown> { return typeof value === "object" && value !== null && !Array.isArray(value); }
function identifier(value: unknown, field: string): string {
  if (typeof value !== "string" || !IDENTIFIER.test(value) || value.trim() !== value) throw new BadRequestException(field + " must be a valid identifier.");
  return value;
}
function timestamp(value: unknown, field: string): string {
  if (typeof value !== "string" || value.length > 40) throw new BadRequestException(field + " must be a canonical ISO timestamp.");
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString() !== value) throw new BadRequestException(field + " must be a canonical ISO timestamp.");
  return value;
}
function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean { return aStart < bEnd && bStart < aEnd; }
export interface StaffAvailabilityWindow { readonly tenantId: string; readonly staffId: string; readonly startsAt: string; readonly endsAt: string; readonly kind: "available" | "unavailable"; }
export interface ExistingStaffAssignment { readonly tenantId: string; readonly assignmentId: string; readonly staffId: string; readonly startsAt: string; readonly endsAt: string; readonly status: "scheduled" | "completed" | "cancelled"; }
export interface StaffAssignment { readonly tenantId: string; readonly assignmentId: string; readonly staffId: string; readonly roleId: string; readonly startsAt: string; readonly endsAt: string; readonly assignedBy: string; readonly reason: string; readonly status: "scheduled"; readonly version: 1; }
/** Pure staff scheduling policy. Trusted tenant context, role authorization and durable conflict serialization belong to the service layer. */
export function validateStaffAssignment(input: unknown, availability: readonly StaffAvailabilityWindow[], existing: readonly ExistingStaffAssignment[]): StaffAssignment {
  if (!isRecord(input)) throw new BadRequestException("Staff assignment must be an object.");
  const allowed = new Set(["tenantId","assignmentId","staffId","roleId","startsAt","endsAt","assignedBy","reason"]);
  if (Object.keys(input).some(key => !allowed.has(key))) throw new BadRequestException("Staff assignment contains unsupported fields.");
  const tenantId=identifier(input.tenantId,"tenantId"), assignmentId=identifier(input.assignmentId,"assignmentId"), staffId=identifier(input.staffId,"staffId");
  const roleId=identifier(input.roleId,"roleId"), assignedBy=identifier(input.assignedBy,"assignedBy");
  const startsAt=timestamp(input.startsAt,"startsAt"), endsAt=timestamp(input.endsAt,"endsAt");
  if (startsAt>=endsAt) throw new BadRequestException("Assignment startsAt must precede endsAt.");
  if (typeof input.reason!=="string" || input.reason.trim()!==input.reason || input.reason.length<1 || input.reason.length>500) throw new BadRequestException("Assignment reason must be non-empty trimmed text of at most 500 characters.");
  if (!Array.isArray(availability) || availability.length<1 || availability.length>100) throw new BadRequestException("At least one bounded availability window is required.");
  let containedByAvailability=false;
  for (const window of availability) {
    if (!isRecord(window)) throw new BadRequestException("Availability window must be an object.");
    if (identifier(window.tenantId,"availability tenantId")!==tenantId || identifier(window.staffId,"availability staffId")!==staffId) throw new BadRequestException("Availability windows must belong to the assigned staff member and tenant.");
    const windowStart=timestamp(window.startsAt,"availability startsAt"), windowEnd=timestamp(window.endsAt,"availability endsAt");
    if (windowStart>=windowEnd) throw new BadRequestException("Availability window startsAt must precede endsAt.");
    if (window.kind!=="available" && window.kind!=="unavailable") throw new BadRequestException("Availability window kind is invalid.");
    if (window.kind==="available" && windowStart<=startsAt && endsAt<=windowEnd) containedByAvailability=true;
    if (window.kind==="unavailable" && overlaps(startsAt,endsAt,windowStart,windowEnd)) throw new BadRequestException("Assignment overlaps an unavailable window.");
  }
  if (!containedByAvailability) throw new BadRequestException("Assignment must fit wholly inside one available window.");
  if (!Array.isArray(existing) || existing.length>500) throw new BadRequestException("Existing assignment set is invalid or exceeds its bound.");
  for (const item of existing) {
    if (!isRecord(item)) throw new BadRequestException("Existing assignment must be an object.");
    const existingTenant=identifier(item.tenantId,"existing tenantId"), existingId=identifier(item.assignmentId,"existing assignmentId"), existingStaff=identifier(item.staffId,"existing staffId");
    const existingStart=timestamp(item.startsAt,"existing startsAt"), existingEnd=timestamp(item.endsAt,"existing endsAt");
    if (existingStart>=existingEnd) throw new BadRequestException("Existing assignment interval is invalid.");
    if (existingTenant!==tenantId) throw new BadRequestException("Existing assignment query must be tenant-scoped.");
    if (existingId===assignmentId) throw new BadRequestException("Assignment ID already exists in this tenant.");
    if (item.status!=="scheduled" && item.status!=="completed" && item.status!=="cancelled") throw new BadRequestException("Existing assignment status is invalid.");
    if (existingStaff===staffId && item.status==="scheduled" && overlaps(startsAt,endsAt,existingStart,existingEnd)) throw new BadRequestException("Staff member already has an overlapping scheduled assignment.");
  }
  return Object.freeze({tenantId,assignmentId,staffId,roleId,startsAt,endsAt,assignedBy,reason:input.reason,status:"scheduled",version:1});
}
