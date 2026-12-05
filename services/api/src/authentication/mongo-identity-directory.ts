import { Injectable } from "@nestjs/common";
import { Document } from "mongodb";
import { MongoService } from "../database/mongo.service";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { TrustedIdentityDirectory } from "./trusted-identity-directory";

const MAX_IDENTIFIER_LENGTH = 128;
const MAX_TENANTS = 100;
const MAX_ENTITLEMENTS = 500;
const MAX_ATTRIBUTES = 100;
const BLOCKED_ATTRIBUTE_KEYS = new Set(["__proto__", "prototype", "constructor"]);

interface MembershipRecord {
  tenantId: string;
  roles: readonly string[];
  permissions: readonly string[];
  attributes?: Readonly<Record<string, string | number | boolean | null>>;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function ownDataValue(value: object, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value")) return undefined;
  return descriptor.value;
}

function isIdentifier(value: unknown): value is string {
  return typeof value === "string" &&
    value.length > 0 &&
    value.length <= MAX_IDENTIFIER_LENGTH &&
    value === value.trim();
}

function immutableIdentifierList(value: unknown): readonly string[] | null {
  if (!Array.isArray(value) ||
      Object.getPrototypeOf(value) !== Array.prototype ||
      value.length > MAX_ENTITLEMENTS) return null;

  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1 || keys.some((key) => typeof key !== "string")) return null;

  const result: string[] = [];
  const seen = new Set<string>();
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor ||
        descriptor.enumerable !== true ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value")) return null;
    const item = descriptor.value;
    if (!isIdentifier(item) || item === "*" || seen.has(item)) return null;
    seen.add(item);
    result.push(item);
  }
  return Object.freeze(result);
}

function immutableAttributes(value: unknown): MembershipRecord["attributes"] | null {
  if (value === undefined) return undefined;
  if (!isPlainRecord(value)) return null;

  const keys = Reflect.ownKeys(value);
  if (keys.length > MAX_ATTRIBUTES || keys.some((key) => typeof key !== "string")) return null;

  const result: Record<string, string | number | boolean | null> = Object.create(null);
  for (const key of keys as string[]) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor ||
        descriptor.enumerable !== true ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        !key ||
        key.length > MAX_IDENTIFIER_LENGTH ||
        BLOCKED_ATTRIBUTE_KEYS.has(key)) return null;
    const item = descriptor.value;
    if (!(item === null ||
        typeof item === "boolean" ||
        (typeof item === "string" && item.length <= 1024) ||
        (typeof item === "number" && Number.isFinite(item)))) return null;
    result[key] = item;
  }
  return Object.freeze(result);
}

function snapshotMembership(value: unknown): MembershipRecord | null {
  if (!isPlainRecord(value)) return null;
  const tenantId = ownDataValue(value, "tenantId");
  const roles = immutableIdentifierList(ownDataValue(value, "roles"));
  const permissions = immutableIdentifierList(ownDataValue(value, "permissions"));
  const attributes = immutableAttributes(ownDataValue(value, "attributes"));
  if (!isIdentifier(tenantId) || !roles || !permissions || attributes === null) return null;
  return Object.freeze({
    tenantId,
    roles,
    permissions,
    ...(attributes === undefined ? {} : { attributes })
  });
}

@Injectable()
export class MongoIdentityDirectory implements TrustedIdentityDirectory {
  constructor(private readonly mongo: MongoService) {}

  isConfigured(): boolean {
    return this.mongo.isConnected;
  }

  async isTokenRevoked(tokenId: string, subjectId: string, tokenIssuedAt: number): Promise<boolean> {
    if (!this.isConfigured() || !isIdentifier(tokenId) || !isIdentifier(subjectId) || !Number.isSafeInteger(tokenIssuedAt)) return true;
    try {
      const now = new Date();
      const revoked = await this.mongo.db.collection<Document & { _id: string; subjectId: string; expiresAt: Date }>("platform_token_revocations").findOne({
        _id: tokenId,
        subjectId,
        expiresAt: { $gt: now }
      }, { projection: { _id: 1 } });
      if (revoked) return true;

      const subjectRevocation = await this.mongo.db.collection<Document & { _id: string; revokedBefore: Date }>("platform_subject_revocations").findOne({
        _id: subjectId,
        revokedBefore: { $gte: new Date(tokenIssuedAt * 1000) }
      }, { projection: { _id: 1 } });
      return subjectRevocation !== null;
    } catch {
      // A revocation-store outage must never turn into successful authentication.
      return true;
    }
  }

  async resolve(
    subjectId: string,
    tenantHint?: string,
    mfaVerified = false
  ): Promise<UlmsAuthenticatedPrincipal | null> {
    if (!this.isConfigured() || !isIdentifier(subjectId) ||
        (tenantHint !== undefined && !isIdentifier(tenantHint))) return null;

    let rows: unknown[];
    try {
      rows = await this.mongo.db.collection("tenant_memberships").aggregate([
        { $match: { subjectId, status: "active" } },
        {
          $lookup: {
            from: "tenant_registry",
            localField: "tenantId",
            foreignField: "slug",
            as: "tenant"
          }
        },
        { $unwind: "$tenant" },
        { $match: { "tenant.status": "active" } },
        { $sort: { tenantId: 1 } },
        { $limit: MAX_TENANTS + 1 },
        { $project: { _id: 0, tenantId: 1, roles: 1, permissions: 1, attributes: 1 } }
      ], { allowDiskUse: false, maxTimeMS: 5000 }).toArray();
    } catch {
      return null;
    }

    if (!Array.isArray(rows) || rows.length === 0 || rows.length > MAX_TENANTS) return null;
    const memberships = rows.map(snapshotMembership);
    if (memberships.some((membership) => membership === null)) return null;

    const validMemberships = memberships as MembershipRecord[];
    const tenantIds = Object.freeze(validMemberships.map((membership) => membership.tenantId));
    if (new Set(tenantIds).size !== tenantIds.length) return null;

    if (tenantHint !== undefined && !tenantIds.includes(tenantHint)) return null;

    // Never union entitlements across tenants. A multi-tenant identity without
    // an explicit tenant selection receives memberships only and is rejected
    // by TenantContextGuard until a tenant is selected.
    const selectedMembership = tenantHint !== undefined
      ? validMemberships.find((membership) => membership.tenantId === tenantHint)
      : validMemberships.length === 1
        ? validMemberships[0]
        : undefined;

    return Object.freeze({
      subjectId,
      tenantIds,
      ...(selectedMembership ? {
        activeTenantId: selectedMembership.tenantId,
        roles: selectedMembership.roles,
        permissions: selectedMembership.permissions,
        ...(selectedMembership.attributes === undefined ? {} : { attributes: selectedMembership.attributes })
      } : {}),
      mfaVerified: mfaVerified === true
    });
  }
}
