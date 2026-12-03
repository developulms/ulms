import { ForbiddenException } from "@nestjs/common";
import {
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

const FORBIDDEN_AGGREGATION_STAGES = new Set(["$lookup", "$unionWith", "$graphLookup", "$out", "$merge"]);

function assertTenantImmutable(update: object): void {
  const operators = update as Record<string, unknown>;
  for (const [operator, value] of Object.entries(operators)) {
    if (operator === "tenantId" || operator.startsWith("tenantId.")) {
      throw new ForbiddenException("tenantId is immutable after document creation.");
    }
    if (value && typeof value === "object") {
      const fields = Object.keys(value);
      if (fields.some((field) => field === "tenantId" || field.startsWith("tenantId."))) {
        throw new ForbiddenException("tenantId is immutable after document creation.");
      }
      if (
        operator === "$rename" &&
        Object.values(value).some((target) => target === "tenantId" || (typeof target === "string" && target.startsWith("tenantId.")))
      ) {
        throw new ForbiddenException("tenantId is immutable after document creation.");
      }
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

  findOne(filter: Filter<TSchema> = {}): Promise<WithId<TSchema> | null> {
    return this.collection.findOne(withTenantScope(filter, this.tenantContext));
  }

  find(filter: Filter<TSchema> = {}): FindCursor<WithId<TSchema>> {
    return this.collection.find(withTenantScope(filter, this.tenantContext));
  }

  async insertOne(document: OptionalUnlessRequiredId<TSchema>): Promise<InsertOneResult<TSchema>> {
    const tenantId = this.tenantContext.tenantId;
    const suppliedTenant = (document as unknown as Record<string, unknown>).tenantId;
    if (suppliedTenant !== undefined && suppliedTenant !== tenantId) {
      throw new ForbiddenException("A document cannot be inserted for another tenant.");
    }
    return this.collection.insertOne({ ...document, tenantId } as OptionalUnlessRequiredId<TSchema>);
  }

  updateOne(filter: Filter<TSchema>, update: UpdateFilter<TSchema>): Promise<UpdateResult<TSchema>> {
    assertTenantImmutable(update);
    return this.collection.updateOne(withTenantScope(filter, this.tenantContext), update);
  }

  updateMany(filter: Filter<TSchema>, update: UpdateFilter<TSchema>): Promise<UpdateResult<TSchema>> {
    assertTenantImmutable(update as UpdateFilter<TenantOwnedDocument>);
    return this.collection.updateMany(withTenantScope(filter, this.tenantContext), update);
  }

  deleteOne(filter: Filter<TSchema>): Promise<DeleteResult> {
    return this.collection.deleteOne(withTenantScope(filter, this.tenantContext));
  }

  deleteMany(filter: Filter<TSchema>): Promise<DeleteResult> {
    return this.collection.deleteMany(withTenantScope(filter, this.tenantContext));
  }

  countDocuments(filter: Filter<TSchema> = {}): Promise<number> {
    return this.collection.countDocuments(withTenantScope(filter, this.tenantContext));
  }

  aggregate<TResult extends Document = Document>(pipeline: readonly Document[]) {
    assertSafeAggregation(pipeline);
    return this.collection.aggregate<TResult>([
      { $match: { tenantId: this.tenantContext.tenantId } },
      ...pipeline
    ]);
  }
}
