import { ForbiddenException } from "@nestjs/common";
import { types as utilTypes } from "node:util";
import { Document, Filter } from "mongodb";
import { TenantContextService } from "./tenant-context.service";

/**
 * Adds the trusted tenant predicate to MongoDB filters.
 * Caller-supplied tenant scope cannot override the active tenant.
 * The top-level filter is copied from own data properties only; getters and
 * Proxy traps are never evaluated while establishing the tenant boundary.
 */
export function withTenantScope<TSchema extends Document>(
  filter: Filter<TSchema>,
  context: TenantContextService
): Filter<TSchema> {
  const tenantId = context.tenantId;
  if (!filter || typeof filter !== "object" || Array.isArray(filter) || utilTypes.isProxy(filter)) {
    throw new TypeError("A plain MongoDB filter record is required.");
  }

  let prototype: object | null;
  let keys: (string | symbol)[];
  try {
    prototype = Object.getPrototypeOf(filter);
    keys = Reflect.ownKeys(filter);
  } catch {
    throw new TypeError("MongoDB filter could not be safely inspected.");
  }
  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError("A plain MongoDB filter record is required.");
  }

  const snapshot: Record<string, unknown> = Object.create(null);
  for (const key of keys) {
    if (typeof key !== "string") throw new TypeError("MongoDB filter cannot contain symbol fields.");
    const descriptor = Object.getOwnPropertyDescriptor(filter, key);
    if (!descriptor || descriptor.enumerable !== true ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
      throw new TypeError("MongoDB filter must contain only enumerable own data properties.");
    }
    snapshot[key] = descriptor.value;
  }

  const requestedTenant = snapshot.tenantId;
  if (requestedTenant !== undefined && requestedTenant !== tenantId) {
    throw new ForbiddenException("A query cannot target a tenant outside the active tenant context.");
  }

  return { ...snapshot, tenantId } as unknown as Filter<TSchema>;
}
