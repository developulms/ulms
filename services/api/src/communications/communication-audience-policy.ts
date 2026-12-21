import { BadRequestException } from "@nestjs/common";
const ID = /^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/;
const MAX = 1000;
export interface CommunicationAudienceApproval { readonly approvalId: string; readonly approvedBy: string; }
export interface CommunicationAudienceInclude {
  readonly allActiveMembers?: boolean; readonly userIds?: readonly string[]; readonly roleIds?: readonly string[];
  readonly cohortIds?: readonly string[]; readonly departmentIds?: readonly string[]; readonly campusIds?: readonly string[];
}
export interface CommunicationAudience {
  readonly audienceId: string; readonly tenantId: string; readonly version: number; readonly createdBy: string;
  readonly include: CommunicationAudienceInclude; readonly excludeUserIds: readonly string[];
  readonly approval?: CommunicationAudienceApproval;
}
export interface CommunicationRecipientContext {
  readonly tenantId: string; readonly userId: string; readonly membershipStatus: "active" | "suspended" | "revoked";
  readonly roleIds?: readonly string[]; readonly cohortIds?: readonly string[];
  readonly departmentIds?: readonly string[]; readonly campusIds?: readonly string[];
}
function isRecord(v: unknown): v is Record<string, unknown> { return typeof v === "object" && v !== null && !Array.isArray(v); }
function id(v: unknown, field: string): string {
  if (typeof v !== "string" || !ID.test(v) || v.trim() !== v) throw new BadRequestException(field + " must be a valid identifier.");
  return v;
}
function ids(v: unknown, field: string): readonly string[] {
  if (v === undefined) return Object.freeze([]);
  if (!Array.isArray(v) || v.length > MAX) throw new BadRequestException(field + " must contain at most " + MAX + " identifiers.");
  const list = v.map((x, i) => id(x, field + "[" + i + "]"));
  if (new Set(list).size !== list.length) throw new BadRequestException(field + " must not contain duplicates.");
  return Object.freeze([...list].sort());
}
/** Strictly validate and freeze a tenant-scoped audience. Persist approval and rule atomically in the caller. */
export function normalizeCommunicationAudience(input: unknown): CommunicationAudience {
  if (!isRecord(input)) throw new BadRequestException("Communication audience must be an object.");
  const allowed = new Set(["audienceId", "tenantId", "version", "createdBy", "include", "excludeUserIds", "approval"]);
  if (Object.keys(input).some(k => !allowed.has(k))) throw new BadRequestException("Communication audience contains unsupported fields.");
  const audienceId = id(input.audienceId, "audienceId"), tenantId = id(input.tenantId, "tenantId"), createdBy = id(input.createdBy, "createdBy");
  if (typeof input.version !== "number" || !Number.isSafeInteger(input.version) || input.version < 1) throw new BadRequestException("Audience version must be a positive safe integer.");
  if (!isRecord(input.include)) throw new BadRequestException("Audience include rules must be an object.");
  const includeAllowed = new Set(["allActiveMembers", "userIds", "roleIds", "cohortIds", "departmentIds", "campusIds"]);
  if (Object.keys(input.include).some(k => !includeAllowed.has(k))) throw new BadRequestException("Audience include rules contain unsupported fields.");
  const allActiveMembers = input.include.allActiveMembers ?? false;
  if (typeof allActiveMembers !== "boolean") throw new BadRequestException("allActiveMembers must be boolean.");
  const userIds = ids(input.include.userIds, "userIds"), roleIds = ids(input.include.roleIds, "roleIds");
  const cohortIds = ids(input.include.cohortIds, "cohortIds"), departmentIds = ids(input.include.departmentIds, "departmentIds");
  const campusIds = ids(input.include.campusIds, "campusIds");
  const count = userIds.length + roleIds.length + cohortIds.length + departmentIds.length + campusIds.length;
  if (allActiveMembers ? count > 0 : count === 0) throw new BadRequestException("Audience must define specific selectors or explicitly target all active tenant members, not both.");
  const excludeUserIds = ids(input.excludeUserIds, "excludeUserIds");
  let approval: CommunicationAudienceApproval | undefined;
  if (input.approval !== undefined) {
    if (!isRecord(input.approval) || Object.keys(input.approval).some(k => !["approvalId", "approvedBy"].includes(k))) throw new BadRequestException("Audience approval is invalid.");
    approval = Object.freeze({ approvalId: id(input.approval.approvalId, "approvalId"), approvedBy: id(input.approval.approvedBy, "approvedBy") });
  }
  if (allActiveMembers && (!approval || approval.approvedBy === createdBy)) throw new BadRequestException("Tenant-wide announcements require an independent approver and approval reference.");
  return Object.freeze({ audienceId, tenantId, version: input.version, createdBy,
    include: Object.freeze({ allActiveMembers, userIds, roleIds, cohortIds, departmentIds, campusIds }),
    excludeUserIds, ...(approval ? { approval } : {}) });
}
function intersects(targets: readonly string[], actual: readonly string[] = []): boolean {
  const values = new Set(actual); return targets.some(x => values.has(x));
}
/** Recipient facts must be resolved from verified server-side identity and membership services. */
export function isCommunicationRecipientIncluded(audienceInput: CommunicationAudience | unknown, recipient: CommunicationRecipientContext): boolean {
  const a = normalizeCommunicationAudience(audienceInput);
  if (!isRecord(recipient) || recipient.tenantId !== a.tenantId || typeof recipient.userId !== "string" ||
      !ID.test(recipient.userId) || recipient.membershipStatus !== "active") return false;
  if (a.excludeUserIds.includes(recipient.userId)) return false;
  if (a.include.allActiveMembers) return true;
  return a.include.userIds.includes(recipient.userId) || intersects(a.include.roleIds, recipient.roleIds) ||
    intersects(a.include.cohortIds, recipient.cohortIds) || intersects(a.include.departmentIds, recipient.departmentIds) ||
    intersects(a.include.campusIds, recipient.campusIds);
}
