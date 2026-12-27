import { BadRequestException } from "@nestjs/common";
import { types as utilTypes } from "node:util";
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/;
function strictRecord(value: unknown, allowed: readonly string[], field: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) || utilTypes.isProxy(value)) throw new BadRequestException(field + " must be a plain, non-proxy object.");
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) throw new BadRequestException(field + " must be a plain object.");
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== "string" || !allowed.includes(key)) throw new BadRequestException(field + " contains unsupported fields.");
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !("value" in descriptor) || descriptor.enumerable !== true) throw new BadRequestException(field + " cannot contain accessor or non-enumerable properties.");
  }
  return value as Record<string, unknown>;
}
function strictArray(value: unknown, field: string, maximum: number): unknown[] {
  if (!Array.isArray(value) || utilTypes.isProxy(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > maximum) throw new BadRequestException(field + " must be a bounded, non-proxy plain array.");
  const values: unknown[] = [];
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !("value" in descriptor) || descriptor.enumerable !== true) throw new BadRequestException(field + " must be dense and cannot contain accessor entries.");
    values.push(descriptor.value);
  }
  for (const key of Reflect.ownKeys(value)) {
    if (key === "length") continue;
    if (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= value.length) throw new BadRequestException(field + " contains unsupported array properties.");
  }
  return values;
}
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
  const record = strictRecord(input, ["tenantId","assignmentId","staffId","roleId","startsAt","endsAt","assignedBy","reason"], "Staff assignment");
  const tenantId=identifier(record.tenantId,"tenantId"), assignmentId=identifier(record.assignmentId,"assignmentId"), staffId=identifier(record.staffId,"staffId");
  const roleId=identifier(record.roleId,"roleId"), assignedBy=identifier(record.assignedBy,"assignedBy");
  const startsAt=timestamp(record.startsAt,"startsAt"), endsAt=timestamp(record.endsAt,"endsAt");
  if (startsAt>=endsAt) throw new BadRequestException("Assignment startsAt must precede endsAt.");
  if (typeof record.reason!=="string" || record.reason.trim()!==record.reason || record.reason.length<1 || record.reason.length>500) throw new BadRequestException("Assignment reason must be non-empty trimmed text of at most 500 characters.");
  const availabilityWindows = strictArray(availability, "Availability windows", 100);
  if (availabilityWindows.length<1) throw new BadRequestException("At least one bounded availability window is required.");
  let containedByAvailability=false;
  for (const value of availabilityWindows) {
    const window = strictRecord(value, ["tenantId","staffId","startsAt","endsAt","kind"], "Availability window");
    if (identifier(window.tenantId,"availability tenantId")!==tenantId || identifier(window.staffId,"availability staffId")!==staffId) throw new BadRequestException("Availability windows must belong to the assigned staff member and tenant.");
    const windowStart=timestamp(window.startsAt,"availability startsAt"), windowEnd=timestamp(window.endsAt,"availability endsAt");
    if (windowStart>=windowEnd) throw new BadRequestException("Availability window startsAt must precede endsAt.");
    if (window.kind!=="available" && window.kind!=="unavailable") throw new BadRequestException("Availability window kind is invalid.");
    if (window.kind==="available" && windowStart<=startsAt && endsAt<=windowEnd) containedByAvailability=true;
    if (window.kind==="unavailable" && overlaps(startsAt,endsAt,windowStart,windowEnd)) throw new BadRequestException("Assignment overlaps an unavailable window.");
  }
  if (!containedByAvailability) throw new BadRequestException("Assignment must fit wholly inside one available window.");
  const existingAssignments = strictArray(existing, "Existing assignments", 500);
  for (const value of existingAssignments) {
    const item = strictRecord(value, ["tenantId","assignmentId","staffId","startsAt","endsAt","status"], "Existing assignment");
    const existingTenant=identifier(item.tenantId,"existing tenantId"), existingId=identifier(item.assignmentId,"existing assignmentId"), existingStaff=identifier(item.staffId,"existing staffId");
    const existingStart=timestamp(item.startsAt,"existing startsAt"), existingEnd=timestamp(item.endsAt,"existing endsAt");
    if (existingStart>=existingEnd) throw new BadRequestException("Existing assignment interval is invalid.");
    if (existingTenant!==tenantId) throw new BadRequestException("Existing assignment query must be tenant-scoped.");
    if (existingId===assignmentId) throw new BadRequestException("Assignment ID already exists in this tenant.");
    if (item.status!=="scheduled" && item.status!=="completed" && item.status!=="cancelled") throw new BadRequestException("Existing assignment status is invalid.");
    if (existingStaff===staffId && item.status==="scheduled" && overlaps(startsAt,endsAt,existingStart,existingEnd)) throw new BadRequestException("Staff member already has an overlapping scheduled assignment.");
  }
  return Object.freeze({tenantId,assignmentId,staffId,roleId,startsAt,endsAt,assignedBy,reason:record.reason,status:"scheduled",version:1});
}
