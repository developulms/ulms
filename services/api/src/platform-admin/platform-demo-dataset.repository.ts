import { Injectable } from "@nestjs/common";
import { ClientSession } from "mongodb";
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

  /**
   * Returns metadata only. Record payloads never leave the platform service
   * during inventory reads; count is computed inside MongoDB.
   */
  async listInventory(session: ClientSession) {
    return this.mongo.db.collection("platform_demo_datasets").aggregate<{
      datasetId: string;
      name: string;
      environment: string;
      enabled: boolean;
      hidden: boolean;
      recordCount: number;
    }>([
      { $sort: { datasetId: 1 } },
      { $limit: 501 },
      {
        $project: {
          _id: 0,
          datasetId: 1,
          name: 1,
          environment: 1,
          enabled: 1,
          hidden: 1,
          recordCount: {
            $cond: [
              { $isArray: "$records" },
              { $size: "$records" },
              -1
            ]
          }
        }
      }
    ], { session, maxTimeMS: 5000 }).toArray();
  }
}
