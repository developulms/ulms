import { ForbiddenException } from "@nestjs/common";
import {
  ClientSession,
  Collection,
  DeleteResult,
  Document,
  Filter,
  FindCursor,
  InsertOneResult,
  OptionalUnlessRequiredId,
  UpdateFilter,
  UpdateResult,
  WithId
} from "mongodb";
import { TenantContextService } from "./tenant-context.service";
import { withTenantScope } from "./tenant-scoped-query";

export interface TenantOwnedDocument extends Document {
  tenantId: string;
}

const FORBIDDEN_AGGREGATION_STAGES = new Set([
  "$lookup", "$unionWith", "$graphLookup", "$out", "$merge",
  "$search", "$searchMeta", "$vectorSearch", "$geoNear", "$changeStream"
]);

function isTenantPath(path: string): boolean {
  return path.split(".").some((segment) => segment === "tenantId");
}

/**
 * MongoDB accepts replacement documents and update pipelines at runtime even
 * when callers bypass TypeScript's UpdateFilter type. Both forms can remove or
 * rewrite tenant ownership, so this boundary accepts only operator updates and
 * validates every nested field path before sending the update to MongoDB.
 */
function assertTenantImmutable(update: unknown): asserts update is Record<string, unknown> {
  if (!update || typeof update !== "object" || Array.isArray(update)) {
    throw new ForbiddenException("Tenant-owned documents require a MongoDB operator update.");
  }

  const entries = Object.entries(update as Record<string, unknown>);
  if (entries.length === 0 || entries.some(([operator]) => !operator.startsWith("$"))) {
    throw new ForbiddenException("Replacement and pipeline updates are not permitted for tenant-owned documents.");
  }

  const visited = new WeakSet<object>();
  const pending: Array<{ value: unknown; operator: string }> = entries.map(([operator, value]) => ({ value, operator }));

  while (pending.length > 0) {
    const current = pending.pop()!;
    const value = current.value;
    if (!value || typeof value !== "object") {
      if (current.operator === "$rename" && typeof value === "string" && isTenantPath(value)) {
        throw new ForbiddenException("tenantId is immutable after document creation.");
      }
      continue;
    }

    if (visited.has(value)) {
      throw new ForbiddenException("Cyclic MongoDB update documents are not permitted.");
    }
    visited.add(value);

    if (Array.isArray(value)) {
      for (const item of value) pending.push({ value: item, operator: current.operator });
      continue;
    }

    for (const [field, nested] of Object.entries(value as Record<string, unknown>)) {
      if (isTenantPath(field)) {
        throw new ForbiddenException("tenantId is immutable after document creation.");
      }
      if (current.operator === "$rename" && typeof nested === "string" && isTenantPath(nested)) {
        throw new ForbiddenException("tenantId is immutable after document creation.");
      }
      pending.push({ value: nested, operator: current.operator });
    }
  }
}
function assertSafeAggregation(pipeline: readonly Document[]): void {
  const inspect = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(inspect);
      return;
    }
    if (!value || typeof value !== "object") return;
    for (const [key, nested] of Object.entries(value)) {
      if (FORBIDDEN_AGGREGATION_STAGES.has(key)) {
        throw new ForbiddenException(`Aggregation stage ${key} is not permitted in a tenant-scoped repository.`);
      }
      inspect(nested);
    }
  };
  inspect(pipeline);
}

/**
 * Tenant-owned collection boundary. Domain repositories should depend on this
 * wrapper instead of calling MongoDB Collection methods directly.
 */
export class TenantMongoCollection<TSchema extends TenantOwnedDocument> {
  constructor(
    private readonly collection: Collection<TSchema>,
    private readonly tenantContext: TenantContextService
  ) {}

  findOne(filter: Filter<TSchema> = {}, session?: ClientSession): Promise<WithId<TSchema> | null> {
    return this.collection.findOne(withTenantScope(filter, this.tenantContext), { session });
  }

  find(filter: Filter<TSchema> = {}, session?: ClientSession): FindCursor<WithId<TSchema>> {
    return this.collection.find(withTenantScope(filter, this.tenantContext), { session });
  }

  async insertOne(document: OptionalUnlessRequiredId<TSchema>, session?: ClientSession): Promise<InsertOneResult<TSchema>> {
    const tenantId = this.tenantContext.tenantId;
    const suppliedTenant = (document as unknown as Record<string, unknown>).tenantId;
    if (suppliedTenant !== undefined && suppliedTenant !== tenantId) {
      throw new ForbiddenException("A document cannot be inserted for another tenant.");
    }
    return this.collection.insertOne({ ...document, tenantId } as OptionalUnlessRequiredId<TSchema>, { session });
  }

  updateOne(filter: Filter<TSchema>, update: UpdateFilter<TSchema>, session?: ClientSession): Promise<UpdateResult<TSchema>> {
    assertTenantImmutable(update);
    return this.collection.updateOne(withTenantScope(filter, this.tenantContext), update, { session });
  }

  updateMany(filter: Filter<TSchema>, update: UpdateFilter<TSchema>, session?: ClientSession): Promise<UpdateResult<TSchema>> {
    assertTenantImmutable(update);
    return this.collection.updateMany(withTenantScope(filter, this.tenantContext), update, { session });
  }

  deleteOne(filter: Filter<TSchema>, session?: ClientSession): Promise<DeleteResult> {
    return this.collection.deleteOne(withTenantScope(filter, this.tenantContext), { session });
  }

  deleteMany(filter: Filter<TSchema>, session?: ClientSession): Promise<DeleteResult> {
    return this.collection.deleteMany(withTenantScope(filter, this.tenantContext), { session });
  }

  countDocuments(filter: Filter<TSchema> = {}, session?: ClientSession): Promise<number> {
    return this.collection.countDocuments(withTenantScope(filter, this.tenantContext), { session });
  }

  aggregate<TResult extends Document = Document>(pipeline: readonly Document[], session?: ClientSession) {
    assertSafeAggregation(pipeline);
    return this.collection.aggregate<TResult>([
      { $match: { tenantId: this.tenantContext.tenantId } },
      ...pipeline
    ], { session });
  }
}
