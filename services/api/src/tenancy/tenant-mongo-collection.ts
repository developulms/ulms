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

function isPlainRecord(value: object): boolean {
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function ownDataEntries(value: object): [string, unknown][] {
  const keys = Reflect.ownKeys(value);
  if (keys.some((key) => typeof key !== "string")) {
    throw new ForbiddenException("Tenant repository inputs must not contain symbol properties.");
  }
  const entries: [string, unknown][] = [];
  for (const key of keys as string[]) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || descriptor.enumerable !== true ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
      throw new ForbiddenException("Tenant repository inputs must contain enumerable data properties only.");
    }
    entries.push([key, descriptor.value]);
  }
  return entries;
}

function assertTenantImmutable(update: object): void {
  // MongoDB update pipelines can rewrite a document through aggregation
  // expressions and bypass the operator-path checks below. Keep them disabled
  // until a pipeline-aware tenant ownership validator exists.
  if (Array.isArray(update)) {
    throw new ForbiddenException("Update pipelines are not permitted in tenant-scoped repositories.");
  }
  if (!isPlainRecord(update)) {
    throw new ForbiddenException("Tenant repository updates must be plain data objects.");
  }

  for (const [operator, value] of ownDataEntries(update)) {
    if (operator === "tenantId" || operator.startsWith("tenantId.")) {
      throw new ForbiddenException("tenantId is immutable after document creation.");
    }
    if (operator.startsWith("$") && value && typeof value === "object" && !Array.isArray(value)) {
      if (!isPlainRecord(value)) {
        throw new ForbiddenException("Tenant repository update operators must use plain data objects.");
      }
      const fields = ownDataEntries(value);
      if (fields.some(([field]) => field === "tenantId" || field.startsWith("tenantId."))) {
        throw new ForbiddenException("tenantId is immutable after document creation.");
      }
      if (
        operator === "$rename" &&
        fields.some(([, target]) => target === "tenantId" ||
          (typeof target === "string" && target.startsWith("tenantId.")))
      ) {
        throw new ForbiddenException("tenantId is immutable after document creation.");
      }
    }
  }
}

function assertSafeAggregation(pipeline: readonly Document[]): void {
  const inspect = (value: unknown): void => {
    if (Array.isArray(value)) {
      if (Object.getPrototypeOf(value) !== Array.prototype) {
        throw new ForbiddenException("Tenant aggregation arrays must use the native array prototype.");
      }
      if (Reflect.ownKeys(value).length !== value.length + 1) {
        throw new ForbiddenException("Tenant aggregation arrays must be dense and contain no extra properties.");
      }
      for (let index = 0; index < value.length; index += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
        if (!descriptor || descriptor.enumerable !== true ||
            !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
          throw new ForbiddenException("Tenant aggregation arrays must contain data values only.");
        }
        inspect(descriptor.value);
      }
      return;
    }
    if (!value || typeof value !== "object") return;
    // Do not silently skip custom-prototype objects: their own enumerable
    // properties could otherwise conceal nested aggregation stages.
    if (!isPlainRecord(value)) {
      throw new ForbiddenException("Tenant aggregation inputs must use plain data objects.");
    }
    for (const [key, nested] of ownDataEntries(value)) {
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
