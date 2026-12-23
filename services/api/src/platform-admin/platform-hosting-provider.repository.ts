import { Injectable } from "@nestjs/common";
import { ClientSession, Document } from "mongodb";
import { MongoService } from "../database/mongo.service";

export interface HostingProviderRecord extends Document {
  readonly _id: string;
  readonly schemaVersion: 1;
  readonly providerId: string;
  readonly version: string;
  readonly status: "active" | "suspended";
  readonly regions: readonly string[];
  readonly resourceTypes: readonly string[];
  readonly capabilities: readonly string[];
  readonly credentialRef: string;
  readonly publishedAt: string;
  readonly registeredBy: string;
  readonly registeredAt: Date;
}

@Injectable()
export class PlatformHostingProviderRepository {
  constructor(private readonly mongo: MongoService) {}

  async insert(record: HostingProviderRecord, session: ClientSession): Promise<void> {
    await this.mongo.db.collection<HostingProviderRecord>("platform_hosting_providers")
      .insertOne(record, { session });
  }

  async list(offset: number, limit: number, session: ClientSession): Promise<HostingProviderRecord[]> {
    return this.mongo.db.collection<HostingProviderRecord>("platform_hosting_providers")
      .find({}, {
        session,
        projection: {
          _id: 1, schemaVersion: 1, providerId: 1, version: 1, status: 1,
          regions: 1, resourceTypes: 1, capabilities: 1, credentialRef: 1,
          publishedAt: 1, registeredBy: 1, registeredAt: 1
        }
      })
      .sort({ registeredAt: -1, _id: 1 })
      .skip(offset)
      .limit(limit)
      .toArray();
  }

  async appendAudit(event: Document, session: ClientSession): Promise<void> {
    await this.mongo.db.collection("platform_audit_events").insertOne(event, { session });
  }
}
