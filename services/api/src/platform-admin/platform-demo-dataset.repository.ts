import { Injectable } from "@nestjs/common";
import { ClientSession, Collection } from "mongodb";
import { MongoService } from "../database/mongo.service";

/**
 * Infrastructure boundary for the platform-owned synthetic demo catalogue.
 * Dataset manifests are platform-scoped, never tenant-owned; consumers must
 * still authorize against the verified active tenant before returning data.
 */
@Injectable()
export class PlatformDemoDatasetRepository {
  constructor(private readonly mongo: MongoService) {}

  async findConsumable(datasetId: string, session: ClientSession) {
    return this.mongo.db.collection("platform_demo_datasets").findOne({
      datasetId,
      enabled: true,
      hidden: false,
      environment: { $in: ["TEST", "SANDBOX"] }
    }, {
      session,
      projection: {
        _id: 0,
        datasetId: 1,
        name: 1,
        description: 1,
        environment: 1,
        records: 1
      }
    });
  }
}
