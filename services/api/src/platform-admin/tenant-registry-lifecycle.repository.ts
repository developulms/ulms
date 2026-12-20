import { Injectable } from "@nestjs/common";
import { ClientSession, Collection, Document, ObjectId, UpdateResult } from "mongodb";
import { MongoService } from "../database/mongo.service";

export interface TenantRegistryLifecycleRecord extends Document {
  readonly _id: ObjectId;
  readonly slug: string;
  readonly status: string;
  readonly updatedAt: Date;
}

/**
 * Privileged platform boundary for lifecycle reads and compare-and-set updates
 * against the global tenant registry. Domain services never access collections.
 */
@Injectable()
export class TenantRegistryLifecycleRepository {
  private get collection(): Collection<TenantRegistryLifecycleRecord> {
    return this.mongo.db.collection<TenantRegistryLifecycleRecord>("tenant_registry");
  }

  constructor(private readonly mongo: MongoService) {}

  findBySlug(slug: string, session: ClientSession): Promise<TenantRegistryLifecycleRecord | null> {
    return this.collection.findOne(
      { slug },
      { session, projection: { _id: 1, slug: 1, status: 1, updatedAt: 1 } }
    );
  }

  compareAndSetLifecycle(input: {
    id: ObjectId;
    slug: string;
    previousStatus: string;
    expectedUpdatedAt: Date;
    status: string;
    updatedAt: Date;
    session: ClientSession;
  }): Promise<UpdateResult<TenantRegistryLifecycleRecord>> {
    return this.collection.updateOne(
      { _id: input.id, slug: input.slug, status: input.previousStatus, updatedAt: input.expectedUpdatedAt },
      { $set: { status: input.status, updatedAt: input.updatedAt } },
      { session: input.session }
    );
  }
}
