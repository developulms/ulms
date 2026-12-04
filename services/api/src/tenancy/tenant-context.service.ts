import { Injectable } from "@nestjs/common";
import { AsyncLocalStorage } from "node:async_hooks";
import { UlmsAuthenticatedPrincipal, UlmsTenantContextValue } from "./tenant.types";

function isIdentifier(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 &&
    value.length <= 128 && value === value.trim();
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

  const tenantIds = Object.freeze([...principal.tenantIds]);
  const roles = principal.roles === undefined ? undefined : Object.freeze([...principal.roles]);
  const permissions = principal.permissions === undefined ? undefined : Object.freeze([...principal.permissions]);
  const attributes = principal.attributes === undefined
    ? undefined
    : Object.freeze({ ...principal.attributes });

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
