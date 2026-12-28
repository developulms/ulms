import { ForbiddenException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import type { ClientSession } from "mongodb";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { TenantNoticeAudience } from "./audiences.types";

interface TenantMembership {
  tenantId: string;
  subjectId: string;
  status: "active" | "suspended" | "revoked";
  roles: string[];
}

const MAX_RECIPIENTS = 5_000;
const MAX_SELECTORS_PER_DIMENSION = 200;

function validSelectors(value: unknown, pattern: RegExp): value is string[] {
  return Array.isArray(value) && value.length <= MAX_SELECTORS_PER_DIMENSION &&
    value.every(item => typeof item === "string" && item === item.trim() && pattern.test(item)) &&
    new Set(value).size === value.length;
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

  async resolve(audience: TenantNoticeAudience, session?: ClientSession): Promise<string[]> {
    if (!audience || typeof audience !== "object" ||
      (audience.matchMode !== "any" && audience.matchMode !== "all") ||
      !validSelectors(audience.roleCodes, /^[a-z][a-z0-9._:-]{1,63}$/) ||
      !validSelectors(audience.cohortIds, /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/) ||
      !validSelectors(audience.userIds, /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/) ||
      audience.roleCodes.length + audience.cohortIds.length + audience.userIds.length === 0) {
      throw new ServiceUnavailableException("A valid, bounded explicit notice audience policy is required.");
    }

    const tenantId = this.context.require().tenantId;
    if (audience.tenantId !== tenantId) {
      throw new ForbiddenException("The notice audience does not belong to the authenticated tenant.");
    }

    if (audience.cohortIds.length > 0) {
      throw new ServiceUnavailableException(
        "Cohort audience resolution is unavailable until tenant-scoped cohort enrolments are integrated."
      );
    }

    const dimensions: Record<string, unknown>[] = [];
    if (audience.roleCodes.length) dimensions.push({ roles: { $in: audience.roleCodes } });
    if (audience.userIds.length) dimensions.push({ subjectId: { $in: audience.userIds } });
    if (dimensions.length === 0) {
      throw new ServiceUnavailableException("An empty or tenant-wide audience is not permitted.");
    }

    const selector = audience.matchMode === "all"
      ? { $and: dimensions }
      : { $or: dimensions };
    const rows = await this.collections
      .forCollection<TenantMembership>("tenant_memberships")
      .find({ tenantId, status: "active", ...selector }, session)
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
      // Treat persisted membership documents as untrusted at the delivery
      // boundary. Never emit malformed subject identifiers as recipients.
      if (row.tenantId !== tenantId || row.status !== "active" ||
        typeof row.subjectId !== "string" ||
        !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(row.subjectId)) return false;
      // Role assignments are persisted data, not a trusted authorization
      // assertion. Bound and validate the complete list before using it.
      const validMembershipRoles = Array.isArray(row.roles) &&
        row.roles.length <= MAX_SELECTORS_PER_DIMENSION &&
        row.roles.every(role => typeof role === "string" &&
          /^[a-z][a-z0-9._:-]{1,63}$/.test(role));
      const roleMatch = audience.roleCodes.length > 0 &&
        validMembershipRoles && row.roles.some(role => audience.roleCodes.includes(role));
      const userMatch = audience.userIds.length > 0 && audience.userIds.includes(row.subjectId);
      const matches = [audience.roleCodes.length === 0 || roleMatch,
        audience.userIds.length === 0 || userMatch];
      return audience.matchMode === "all" ? matches.every(Boolean) : roleMatch || userMatch;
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
