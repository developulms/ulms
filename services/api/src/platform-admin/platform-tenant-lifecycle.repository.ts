import { Injectable } from "@nestjs/common";
import { ClientSession, Document } from "mongodb";
import { MongoService } from "../database/mongo.service";

export interface TenantRegistryRecord extends Document {
  slug: string;
  name: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class PlatformTenantLifecycleRepository {
  constructor(private readonly mongo: MongoService) {}

  async insertTenant(record: {
    slug: string; name: string; status: string; createdAt: Date; updatedAt: Date;
  }, session: ClientSession): Promise<void> {
    await this.mongo.db.collection<TenantRegistryRecord>("tenant_registry").insertOne(record as TenantRegistryRecord, { session });
  }

  async findTenant(slug: string, session: ClientSession): Promise<TenantRegistryRecord | null> {
    return this.mongo.db.collection<TenantRegistryRecord>("tenant_registry").findOne({ slug }, { session });
  }

  async transitionTenant(input: {
    slug: string;
    currentStatus: string;
    expectedUpdatedAt: Date;
    targetStatus: string;
    updatedAt: Date;
    session: ClientSession;
  }): Promise<boolean> {
    const result = await this.mongo.db.collection<TenantRegistryRecord>("tenant_registry").updateOne(
      { slug: input.slug, status: input.currentStatus, updatedAt: input.expectedUpdatedAt },
      { $set: { status: input.targetStatus, updatedAt: input.updatedAt } },
      { session: input.session }
    );
    return result.matchedCount === 1;
  }
}
