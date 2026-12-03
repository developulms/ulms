import { ForbiddenException } from "@nestjs/common";
import { Document, Filter } from "mongodb";
import { TenantContextService } from "./tenant-context.service";

/**
 * Adds the trusted tenant predicate to MongoDB filters.
 * A caller cannot override the active tenant by supplying a different tenantId.
 */
export function withTenantScope<TSchema extends Document>(
  filter: Filter<TSchema>,
  context: TenantContextService
): Filter<TSchema> {
  const tenantId = context.tenantId;
  const requestedTenant = (filter as unknown as Record<string, unknown>).tenantId;

  if (requestedTenant !== undefined && requestedTenant !== tenantId) {
    throw new ForbiddenException("A query cannot target a tenant outside the active tenant context.");
  }

  return { ...filter, tenantId } as unknown as Filter<TSchema>;
}
