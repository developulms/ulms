import { Injectable } from "@nestjs/common";
import { AsyncLocalStorage } from "node:async_hooks";
import { UlmsAuthenticatedPrincipal, UlmsTenantContextValue } from "./tenant.types";

const MAX_IDENTIFIER_LENGTH = 128;
const MAX_TENANTS = 100;
const MAX_ENTITLEMENTS = 500;
const MAX_ATTRIBUTES = 100;
const BLOCKED_ATTRIBUTE_KEYS = new Set(["__proto__", "prototype", "constructor"]);

function isIdentifier(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 &&
    value.length <= MAX_IDENTIFIER_LENGTH && value === value.trim();
}

function immutableStringList(value: unknown, label: string, maximum: number, required: boolean): readonly string[] | undefined {
  if (value === undefined && !required) return undefined;
  if (!Array.isArray(value) || (required && value.length === 0) || value.length > maximum) {
    throw new Error(`Tenant context principal contains invalid ${label}.`);
  }
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of value as unknown[]) {
    if (!isIdentifier(item) || seen.has(item)) {
      throw new Error(`Tenant context principal contains invalid ${label}.`);
    }
    seen.add(item);
    result.push(item);
  }
  return Object.freeze(result);
}

function immutableAttributes(value: unknown): UlmsAuthenticatedPrincipal["attributes"] {
  if (value === undefined) return undefined;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Tenant context principal contains invalid attributes.");
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new Error("Tenant context principal contains invalid attributes.");
  }
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > MAX_ATTRIBUTES) {
    throw new Error("Tenant context principal contains invalid attributes.");
  }
  const result: Record<string, string | number | boolean | null> = Object.create(null);
  for (const [key, item] of entries) {
    if (
      !key || key.length > MAX_IDENTIFIER_LENGTH || BLOCKED_ATTRIBUTE_KEYS.has(key) ||
      !(item === null || typeof item === "string" || typeof item === "boolean" ||
        (typeof item === "number" && Number.isFinite(item))) ||
      (typeof item === "string" && item.length > 1024)
    ) {
      throw new Error("Tenant context principal contains invalid attributes.");
    }
    result[key] = item;
  }
  return Object.freeze(result);
}

function immutablePrincipal(
  principal: UlmsAuthenticatedPrincipal | undefined,
  tenantId: string,
  subjectId: string
): UlmsAuthenticatedPrincipal | undefined {
  if (principal === undefined) return undefined;
  if (
    !principal ||
    principal.subjectId !== subjectId ||
    !Array.isArray(principal.tenantIds) ||
    !principal.tenantIds.includes(tenantId)
  ) {
    throw new Error("Tenant context principal does not authorize the selected tenant and subject.");
  }

  const tenantIds = immutableStringList(principal.tenantIds, "tenant memberships", MAX_TENANTS, true)!;
  if (principal.activeTenantId !== undefined &&
      (!isIdentifier(principal.activeTenantId) || !tenantIds.includes(principal.activeTenantId))) {
    throw new Error("Tenant context principal contains an invalid active tenant.");
  }
  if (principal.mfaVerified !== undefined && typeof principal.mfaVerified !== "boolean") {
    throw new Error("Tenant context principal contains invalid MFA state.");
  }

  const roles = immutableStringList(principal.roles, "roles", MAX_ENTITLEMENTS, false);
  const permissions = immutableStringList(principal.permissions, "permissions", MAX_ENTITLEMENTS, false);
  const attributes = immutableAttributes(principal.attributes);

  return Object.freeze({
    subjectId: principal.subjectId,
    tenantIds,
    ...(principal.activeTenantId === undefined ? {} : { activeTenantId: principal.activeTenantId }),
    ...(roles === undefined ? {} : { roles }),
    ...(permissions === undefined ? {} : { permissions }),
    ...(principal.mfaVerified === undefined ? {} : { mfaVerified: principal.mfaVerified }),
    ...(attributes === undefined ? {} : { attributes })
  });
}

@Injectable()
export class TenantContextService {
  private readonly storage = new AsyncLocalStorage<UlmsTenantContextValue>();

  run<T>(context: UlmsTenantContextValue, callback: () => T): T {
    if (!context || !isIdentifier(context.tenantId) || !isIdentifier(context.subjectId)) {
      throw new Error("A valid tenant and subject are required to establish tenant context.");
    }

    const principal = immutablePrincipal(context.principal, context.tenantId, context.subjectId);
    const snapshot: UlmsTenantContextValue = Object.freeze({
      tenantId: context.tenantId,
      subjectId: context.subjectId,
      ...(principal === undefined ? {} : { principal })
    });
    return this.storage.run(snapshot, callback);
  }

  get current(): UlmsTenantContextValue | undefined {
    return this.storage.getStore();
  }

  require(): UlmsTenantContextValue {
    const context = this.current;
    if (!context) {
      throw new Error("Tenant context is required for this operation.");
    }
    return context;
  }

  get tenantId(): string {
    return this.require().tenantId;
  }
}
