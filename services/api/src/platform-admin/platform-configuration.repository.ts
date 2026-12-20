import { Injectable } from "@nestjs/common";
import { ClientSession, Document } from "mongodb";
import { MongoService } from "../database/mongo.service";

export interface PlatformConfigurationIdentity {
  scope: "platform" | "tenant";
  tenantId: string | null;
  key: string;
}

@Injectable()
export class PlatformConfigurationRepository {
  constructor(private readonly mongo: MongoService) {}

  async findLatest(identity: PlatformConfigurationIdentity, session: ClientSession): Promise<{ version: number } | null> {
    return this.mongo.db.collection<Document>("platform_configuration_versions")
      .find(identity, { session, projection: { version: 1 } })
      .sort({ version: -1 }).limit(1).next() as Promise<{ version: number } | null>;
  }

  async retireCurrent(identity: PlatformConfigurationIdentity, session: ClientSession): Promise<void> {
    await this.mongo.db.collection("platform_configuration_versions")
      .updateMany({ ...identity, isCurrent: true }, { $set: { isCurrent: false } }, { session });
  }

  async insertVersion(document: Document, session: ClientSession): Promise<void> {
    await this.mongo.db.collection("platform_configuration_versions").insertOne(document, { session });
  }

  async findCurrent(identity: PlatformConfigurationIdentity, session: ClientSession): Promise<Document | null> {
    return this.mongo.db.collection<Document>("platform_configuration_versions").findOne(
      { ...identity, isCurrent: true },
      { session, projection: { scope: 1, tenantId: 1, key: 1, version: 1, value: 1, createdAt: 1 } }
    );
  }
}
