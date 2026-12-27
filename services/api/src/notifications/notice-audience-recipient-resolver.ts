import { ForbiddenException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { TenantNoticeAudience } from "./audiences.types";

interface TenantMembership {
  tenantId: string;
  subjectId: string;
  status: "active" | "suspended" | "revoked";
  roles: string[];
}

interface AudienceSnapshot {
  tenantId: string;
  matchMode: "any" | "all";
  roleCodes: readonly string[];
  cohortIds: readonly string[];
  userIds: readonly string[];
}

const MAX_RECIPIENTS = 5_000;
const MAX_SELECTOR_VALUES = 500;
const MAX_SELECTOR_LENGTH = 128;

function ownDataValue(record: object, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(record, key);
  if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) {
    throw new Error("Audience policy fields must be enumerable own data properties.");
  }
  return descriptor.value;
}

function snapshotIdentifiers(value: unknown): string[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) {
    throw new Error("Audience selectors must be ordinary arrays.");
  }

  const keys = Reflect.ownKeys(value);
  const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
  const length = lengthDescriptor && "value" in lengthDescriptor ? lengthDescriptor.value : -1;
  if (!Number.isSafeInteger(length) || length < 0 || length > MAX_SELECTOR_VALUES ||
      keys.length !== length + 1 || !keys.includes("length")) {
    throw new Error("Audience selector arrays must be dense, bounded and contain no extra properties.");
  }

  const result: string[] = [];
  for (let index = 0; index < length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor) ||
        typeof descriptor.value !== "string" || descriptor.value.length === 0 ||
        descriptor.value.length > MAX_SELECTOR_LENGTH || descriptor.value.trim() !== descriptor.value) {
      throw new Error("Audience selector identifiers must be bounded own data strings.");
    }
    if (!result.includes(descriptor.value)) result.push(descriptor.value);
  }
  return result;
}

function snapshotAudience(input: unknown): AudienceSnapshot {
  try {
    if (input === null || typeof input !== "object" || Array.isArray(input) ||
        (Object.getPrototypeOf(input) !== Object.prototype && Object.getPrototypeOf(input) !== null)) {
      throw new Error("Audience policy must be a plain record.");
    }

    const keys = Reflect.ownKeys(input);
    const allowedKeys = new Set(["_id", "noticeId", "tenantId", "matchMode", "roleCodes", "cohortIds", "userIds"]);
    if (keys.some(key => typeof key !== "string" || !allowedKeys.has(key))) {
      throw new Error("Audience policy contains unsupported properties.");
    }

    const tenantId = ownDataValue(input, "tenantId");
    const matchMode = ownDataValue(input, "matchMode");
    if (typeof tenantId !== "string" || tenantId.length === 0 ||
        tenantId.length > MAX_SELECTOR_LENGTH || tenantId.trim() !== tenantId ||
        (matchMode !== "any" && matchMode !== "all")) {
      throw new Error("Audience policy tenant and match mode are invalid.");
    }

    return Object.freeze({
      tenantId,
      matchMode,
      roleCodes: Object.freeze(snapshotIdentifiers(ownDataValue(input, "roleCodes"))),
      cohortIds: Object.freeze(snapshotIdentifiers(ownDataValue(input, "cohortIds"))),
      userIds: Object.freeze(snapshotIdentifiers(ownDataValue(input, "userIds")))
    });
  } catch {
    // Reflection can invoke Proxy traps; contain their failures at this boundary.
    // Accessor descriptors are rejected without invoking their getters.
    throw new ServiceUnavailableException("A valid explicit notice audience policy is required.");
  }
}

/**
 * Resolves explicit notice selectors against active membership records.
 *
 * Cohort resolution deliberately fails closed until a canonical, tenant-scoped
 * cohort-enrolment source is available. It must never silently omit that
 * selector and accidentally broaden a message's audience.
 */
@Injectable()
export class NoticeAudienceRecipientResolver {
  constructor(
    private readonly collections: TenantMongoCollectionFactory,
    private readonly context: TenantContextService
  ) {}

  async resolve(audience: TenantNoticeAudience): Promise<string[]> {
    const policy = snapshotAudience(audience);
    const tenantId = this.context.require().tenantId;
    if (policy.tenantId !== tenantId) {
      throw new ForbiddenException("The notice audience does not belong to the authenticated tenant.");
    }

    if (policy.cohortIds.length > 0) {
      throw new ServiceUnavailableException(
        "Cohort audience resolution is unavailable until tenant-scoped cohort enrolments are integrated."
      );
    }

    const dimensions: Record<string, unknown>[] = [];
    if (policy.roleCodes.length) dimensions.push({ roles: { $in: policy.roleCodes } });
    if (policy.userIds.length) dimensions.push({ subjectId: { $in: policy.userIds } });
    if (dimensions.length === 0) {
      throw new ServiceUnavailableException("An empty or tenant-wide audience is not permitted.");
    }

    const selector = policy.matchMode === "all"
      ? { $and: dimensions }
      : { $or: dimensions };
    const rows = await this.collections
      .forCollection<TenantMembership>("tenant_memberships")
      .find({ tenantId, status: "active", ...selector })
      .sort({ subjectId: 1 })
      .limit(MAX_RECIPIENTS + 1)
      .toArray();

    if (rows.length > MAX_RECIPIENTS) {
      throw new ServiceUnavailableException(
        "The resolved audience exceeds the safe batch limit; narrow the selectors before publication."
      );
    }

    // Re-check match semantics in application code so mocks, future query
    // adapters and database operator changes cannot broaden the result set.
    const recipients = rows.filter(row => {
      if (row.tenantId !== tenantId || row.status !== "active") return false;
      const roleMatch = policy.roleCodes.length > 0 &&
        Array.isArray(row.roles) && row.roles.some(role => policy.roleCodes.includes(role));
      const userMatch = policy.userIds.length > 0 && policy.userIds.includes(row.subjectId);
      const matches = [policy.roleCodes.length === 0 || roleMatch,
        policy.userIds.length === 0 || userMatch];
      return policy.matchMode === "all" ? matches.every(Boolean) : roleMatch || userMatch;
    }).map(row => row.subjectId);

    const resolved = [...new Set(recipients)].sort();
    if (resolved.length === 0) {
      throw new ServiceUnavailableException(
        "The explicit notice audience currently resolves to no active tenant members."
      );
    }
    return resolved;
  }
}
