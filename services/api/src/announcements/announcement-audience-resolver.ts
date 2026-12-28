import { ForbiddenException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { types as utilTypes } from "node:util";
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
  if (!Array.isArray(value) || utilTypes.isProxy(value)) return false;
  try {
    if (Object.getPrototypeOf(value) !== Array.prototype || value.length > MAX_ROLES_PER_MEMBERSHIP) return false;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1 || keys.some(key => key !== "length" &&
        (typeof key !== "string" || !/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= value.length))) return false;
    const descriptors = Object.getOwnPropertyDescriptors(value);
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = descriptors[String(index)];
      if (!descriptor || descriptor.enumerable !== true || !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
          typeof descriptor.value !== "string" || !ROLE_CODE.test(descriptor.value)) return false;
    }
    return true;
  } catch {
    return false;
  }
}

function membershipSnapshot(value: unknown): TenantMembership | null {
  if (!value || typeof value !== "object" || Array.isArray(value) || utilTypes.isProxy(value)) return null;
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const read = (key: string, required = true): unknown => {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor) return required ? undefined : null;
      if (descriptor.enumerable !== true || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
        throw new TypeError("Membership fields must be enumerable own data properties.");
      }
      return descriptor.value;
    };
    const tenantId = read("tenantId");
    const subjectId = read("subjectId");
    const status = read("status");
    const roles = read("roles", false);
    if (typeof tenantId !== "string" || typeof subjectId !== "string" ||
        (status !== "active" && status !== "suspended" && status !== "revoked") ||
        (roles !== null && !validMembershipRoles(roles))) return null;
    return { tenantId, subjectId, status, roles: (roles ?? []) as string[] };
  } catch {
    return null;
  }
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
    const resolved = [...new Set(rows.flatMap(row => {
      const member = membershipSnapshot(row);
      if (!member || member.tenantId !== tenantId || member.status !== "active" ||
          !IDENTIFIER.test(member.subjectId)) return [];
      const roleMatch = member.roles.some(role => roles.includes(role));
      return roleMatch || users.includes(member.subjectId) ? [member.subjectId] : [];
    }))].sort();

    if (resolved.length === 0) {
      throw new ServiceUnavailableException("The explicit announcement audience resolves to no active tenant members.");
    }
    return resolved;
  }
}
