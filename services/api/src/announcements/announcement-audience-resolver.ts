import { ForbiddenException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import type { ClientSession } from "mongodb";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { AnnouncementAudienceScope } from "./announcements.types";

interface TenantMembership {
  tenantId: string;
  subjectId: string;
  status: "active" | "suspended" | "revoked";
  roles: string[];
}

const MAX_RECIPIENTS = 5_000;
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const ROLE_CODE = /^[A-Za-z][A-Za-z0-9._:-]{0,63}$/;
const MAX_ROLES_PER_MEMBERSHIP = 200;

function validMembershipRoles(value: unknown): value is string[] {
  return Array.isArray(value) && value.length <= MAX_ROLES_PER_MEMBERSHIP &&
    value.every(role => typeof role === "string" && ROLE_CODE.test(role));
}

/**
 * Resolve only explicit role and individual-user selectors against active
 * memberships in the trusted tenant. Unsupported dimensions fail closed;
 * they are never silently dropped or widened into a tenant-wide broadcast.
 */
@Injectable()
export class AnnouncementAudienceResolver {
  constructor(
    private readonly collections: TenantMongoCollectionFactory,
    private readonly context: TenantContextService
  ) {}

  async resolve(scopes: AnnouncementAudienceScope[], session?: ClientSession): Promise<string[]> {
    if (!Array.isArray(scopes) || scopes.length < 1 || scopes.length > 100) {
      throw new ServiceUnavailableException("A bounded explicit announcement audience is required.");
    }

    const tenantId = this.context.require().tenantId;
    const roleIds: string[] = [];
    const userIds: string[] = [];
    for (const scope of scopes) {
      if (!scope || typeof scope !== "object" || scope.tenantId !== tenantId) {
        throw new ForbiddenException("The announcement audience is outside the authenticated tenant.");
      }
      if (scope.kind === "ROLE" && typeof scope.targetId === "string" && IDENTIFIER.test(scope.targetId)) {
        roleIds.push(scope.targetId);
      } else if (scope.kind === "USER" && typeof scope.targetId === "string" && IDENTIFIER.test(scope.targetId)) {
        userIds.push(scope.targetId);
      } else {
        throw new ServiceUnavailableException(
          "This announcement audience dimension is not yet backed by a canonical tenant-scoped recipient source."
        );
      }
    }

    const roles = [...new Set(roleIds)];
    const users = [...new Set(userIds)];
    if (roles.length + users.length === 0 || roles.length + users.length > 100) {
      throw new ServiceUnavailableException("The announcement audience selectors are empty or exceed the safe bound.");
    }

    const dimensions: Record<string, unknown>[] = [];
    if (roles.length) dimensions.push({ roles: { $in: roles } });
    if (users.length) dimensions.push({ subjectId: { $in: users } });
    const rows = await this.collections
      .forCollection<TenantMembership>("tenant_memberships")
      .find({ tenantId, status: "active", $or: dimensions }, session)
      .sort({ subjectId: 1 })
      .limit(MAX_RECIPIENTS + 1)
      .toArray();

    if (rows.length > MAX_RECIPIENTS) {
      throw new ServiceUnavailableException("The resolved announcement audience exceeds the safe batch limit.");
    }
    // Persisted membership documents are untrusted at the final delivery boundary.
    // Malformed subject IDs are never emitted, and malformed role arrays cannot
    // qualify a member through a role selector.
    const resolved = [...new Set(rows.filter(row => {
      if (row.tenantId !== tenantId || row.status !== "active" ||
          typeof row.subjectId !== "string" || !IDENTIFIER.test(row.subjectId)) return false;
      const roleMatch = validMembershipRoles(row.roles) && row.roles.some(role => roles.includes(role));
      return roleMatch || users.includes(row.subjectId);
    }).map(row => row.subjectId))].sort();

    if (resolved.length === 0) {
      throw new ServiceUnavailableException("The explicit announcement audience resolves to no active tenant members.");
    }
    return resolved;
  }
}
