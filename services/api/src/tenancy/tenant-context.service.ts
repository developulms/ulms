import { Injectable } from "@nestjs/common";
import { AsyncLocalStorage } from "node:async_hooks";
import { types as utilTypes } from "node:util";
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

function ownDataValue(value: object, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  if (!descriptor) return undefined;
  if (!Object.prototype.hasOwnProperty.call(descriptor, "value")) {
    throw new Error("Tenant context principal contains accessor-backed data.");
  }
  return descriptor.value;
}

function immutableStringList(value: unknown, label: string, maximum: number, required: boolean): readonly string[] | undefined {
  if (value === undefined && !required) return undefined;
  if (utilTypes.isProxy(value) || !Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype ||
      (required && value.length === 0) || value.length > maximum) {
    throw new Error(`Tenant context principal contains invalid ${label}.`);
  }
  if (Object.getOwnPropertySymbols(value).length > 0) {
    throw new Error(`Tenant context principal contains invalid ${label}.`);
  }
  const seen = new Set<string>();
  const result: string[] = [];
  for (let index = 0; index < value.length; index += 1) {
    const key = String(index);
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true) {
      throw new Error(`Tenant context principal contains invalid ${label}.`);
    }
    const item = descriptor.value;
    if (!isIdentifier(item) || seen.has(item)) {
      throw new Error(`Tenant context principal contains invalid ${label}.`);
    }
    seen.add(item);
    result.push(item);
  }
  const keys = Reflect.ownKeys(value);
  if (keys.some((key) => typeof key !== "string" ||
      (key !== "length" && !/^(0|[1-9]\d*)$/.test(key)) ||
      (typeof key === "string" && key !== "length" && Number(key) >= value.length))) {
    throw new Error(`Tenant context principal contains invalid ${label}.`);
  }
  return Object.freeze(result);
}

function immutableAttributes(value: unknown): UlmsAuthenticatedPrincipal["attributes"] {
  if (value === undefined) return undefined;
  if (!value || typeof value !== "object" || utilTypes.isProxy(value) || Array.isArray(value)) {
    throw new Error("Tenant context principal contains invalid attributes.");
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new Error("Tenant context principal contains invalid attributes.");
  }
  if (Object.getOwnPropertySymbols(value).length > 0) {
    throw new Error("Tenant context principal contains invalid attributes.");
  }
  const entries = Object.entries(Object.getOwnPropertyDescriptors(value));
  if (entries.length > MAX_ATTRIBUTES) {
    throw new Error("Tenant context principal contains invalid attributes.");
  }
  const result: Record<string, string | number | boolean | null> = Object.create(null);
  for (const [key, descriptor] of entries) {
    if (!Object.prototype.hasOwnProperty.call(descriptor, "value") || descriptor.enumerable !== true) {
      throw new Error("Tenant context principal contains invalid attributes.");
    }
    const item = descriptor.value;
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

function immutableAuthenticationContext(
  value: unknown
): UlmsAuthenticatedPrincipal["authenticationContext"] {
  if (value === undefined) return undefined;
  if (!value || typeof value !== "object" || utilTypes.isProxy(value) || Array.isArray(value)) {
    throw new Error("Tenant context principal contains invalid authentication context.");
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new Error("Tenant context principal contains invalid authentication context.");
  }
  const keys = Reflect.ownKeys(value);
  if (keys.some((key) => typeof key !== "string" || !["acr", "amr", "authTime"].includes(key))) {
    throw new Error("Tenant context principal contains invalid authentication context.");
  }
  for (const key of keys as string[]) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || descriptor.enumerable !== true ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
      throw new Error("Tenant context principal contains invalid authentication context.");
    }
  }
  const acr = ownDataValue(value, "acr");
  const amr = immutableStringList(ownDataValue(value, "amr"), "authentication methods", 20, false);
  const authTime = ownDataValue(value, "authTime");
  if ((acr !== undefined && (typeof acr !== "string" || acr.length === 0 || acr.length > 256 || acr !== acr.trim())) ||
      (authTime !== undefined && (typeof authTime !== "number" || !Number.isSafeInteger(authTime) || authTime < 0))) {
    throw new Error("Tenant context principal contains invalid authentication context.");
  }
  return Object.freeze({
    ...(acr === undefined ? {} : { acr }),
    ...(amr === undefined ? {} : { amr }),
    ...(authTime === undefined ? {} : { authTime })
  });
}

function immutablePrincipal(
  principal: UlmsAuthenticatedPrincipal | undefined,
  tenantId: string,
  subjectId: string
): UlmsAuthenticatedPrincipal | undefined {
  if (principal === undefined) return undefined;
  if (!principal || typeof principal !== "object" || utilTypes.isProxy(principal) ||
      (Object.getPrototypeOf(principal) !== Object.prototype && Object.getPrototypeOf(principal) !== null) ||
      Object.getOwnPropertySymbols(principal).length > 0) {
    throw new Error("Tenant context principal is malformed.");
  }

  const resolvedSubjectId = ownDataValue(principal, "subjectId");
  const tenantValue = ownDataValue(principal, "tenantIds");
  const activeTenantId = ownDataValue(principal, "activeTenantId");
  const rolesValue = ownDataValue(principal, "roles");
  const permissionsValue = ownDataValue(principal, "permissions");
  const mfaVerified = ownDataValue(principal, "mfaVerified");
  const authenticationContextValue = ownDataValue(principal, "authenticationContext");
  const attributesValue = ownDataValue(principal, "attributes");
  if (resolvedSubjectId !== subjectId || !Array.isArray(tenantValue)) {
    throw new Error("Tenant context principal does not authorize the selected tenant and subject.");
  }

  const tenantIds = immutableStringList(tenantValue, "tenant memberships", MAX_TENANTS, true)!;
  if (!tenantIds.includes(tenantId)) {
    throw new Error("Tenant context principal does not authorize the selected tenant and subject.");
  }
  if (activeTenantId !== undefined &&
      (!isIdentifier(activeTenantId) || !tenantIds.includes(activeTenantId))) {
    throw new Error("Tenant context principal contains an invalid active tenant.");
  }
  if (mfaVerified !== undefined && typeof mfaVerified !== "boolean") {
    throw new Error("Tenant context principal contains invalid MFA state.");
  }

  const roles = immutableStringList(rolesValue, "roles", MAX_ENTITLEMENTS, false);
  const permissions = immutableStringList(permissionsValue, "permissions", MAX_ENTITLEMENTS, false);
  const authenticationContext = immutableAuthenticationContext(authenticationContextValue);
  const attributes = immutableAttributes(attributesValue);

  return Object.freeze({
    subjectId: resolvedSubjectId as string,
    tenantIds,
    ...(activeTenantId === undefined ? {} : { activeTenantId }),
    ...(roles === undefined ? {} : { roles }),
    ...(permissions === undefined ? {} : { permissions }),
    ...(mfaVerified === undefined ? {} : { mfaVerified }),
    ...(authenticationContext === undefined ? {} : { authenticationContext }),
    ...(attributes === undefined ? {} : { attributes })
  });
}

@Injectable()
export class TenantContextService {
  private readonly storage = new AsyncLocalStorage<UlmsTenantContextValue>();

  run<T>(context: UlmsTenantContextValue, callback: () => T): T {
    if (!context || typeof context !== "object" || utilTypes.isProxy(context) ||
        (Object.getPrototypeOf(context) !== Object.prototype && Object.getPrototypeOf(context) !== null) ||
        Object.getOwnPropertySymbols(context).length > 0) {
      throw new Error("A valid tenant and subject are required to establish tenant context.");
    }
    const tenantId = ownDataValue(context, "tenantId");
    const subjectId = ownDataValue(context, "subjectId");
    const suppliedPrincipal = ownDataValue(context, "principal");
    if (!isIdentifier(tenantId) || !isIdentifier(subjectId)) {
      throw new Error("A valid tenant and subject are required to establish tenant context.");
    }

    const principal = immutablePrincipal(suppliedPrincipal as UlmsAuthenticatedPrincipal | undefined, tenantId, subjectId);
    const snapshot: UlmsTenantContextValue = Object.freeze({
      tenantId,
      subjectId,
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
