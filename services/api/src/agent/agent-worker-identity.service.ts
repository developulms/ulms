import { Injectable } from "@nestjs/common";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { AgentWorkerMongoService } from "./agent-worker-mongo.service";

const MAX_ENTITLEMENTS = 500;

function safeIdentifiers(value: unknown): readonly string[] | null {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype ||
      value.length > MAX_ENTITLEMENTS || Reflect.ownKeys(value).length !== value.length + 1) return null;
  const result: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < value.length; i += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
    const item = descriptor && "value" in descriptor ? descriptor.value : undefined;
    if (!descriptor || !descriptor.enumerable || typeof item !== "string" ||
        !item || item.length > 128 || item !== item.trim() || seen.has(item)) return null;
    seen.add(item);
    result.push(item);
  }
  return Object.freeze(result);
}

/** Resolves fresh tenant entitlements from the dedicated read-only identity collections. */
@Injectable()
export class AgentWorkerIdentityService {
  constructor(private readonly mongo: AgentWorkerMongoService) {}

  async resolve(subjectId: string, tenantId: string): Promise<UlmsAuthenticatedPrincipal | null> {
    if (!this.mongo.isConnected || !subjectId || subjectId.length > 128 ||
        !tenantId || tenantId.length > 128) return null;
    const [membership, tenant] = await Promise.all([
      this.mongo.db.collection("tenant_memberships").findOne(
        { subjectId, tenantId, status: "active" },
        { projection: { _id: 0, tenantId: 1, roles: 1, permissions: 1, attributes: 1 }, maxTimeMS: 5000 }
      ),
      this.mongo.db.collection("tenant_registry").findOne(
        { slug: tenantId, status: "active" },
        { projection: { _id: 1 }, maxTimeMS: 5000 }
      )
    ]);
    if (!membership || !tenant) return null;
    const roles = safeIdentifiers(membership.roles);
    const permissions = safeIdentifiers(membership.permissions);
    if (!roles || !permissions || membership.tenantId !== tenantId) return null;
    return Object.freeze({
      subjectId,
      tenantIds: Object.freeze([tenantId]),
      activeTenantId: tenantId,
      roles,
      permissions,
      mfaVerified: false
    });
  }
}
