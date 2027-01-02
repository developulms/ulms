import { Injectable } from "@nestjs/common";
import { ClientSession, Document } from "mongodb";
import { MongoService } from "../database/mongo.service";

export interface PlatformConfigurationRevisionRecord extends Document {
  readonly _id: string;
  readonly configKey: string;
  readonly revision: number;
  readonly isCurrent: boolean;
  readonly createdBy: string;
  readonly changeReason: string;
  readonly createdAt: Date;
}

@Injectable()
export class PlatformConfigurationRevisionInventoryRepository {
  constructor(private readonly mongo: MongoService) {}

  async list(input: {
    configKey?: string;
    offset: number;
    limit: number;
    session: ClientSession;
  }): Promise<PlatformConfigurationRevisionRecord[]> {
    return this.mongo.db.collection<PlatformConfigurationRevisionRecord>("platform_configurations").find({
      scope: "platform",
      tenantId: null,
      ...(input.configKey ? { configKey: input.configKey } : {})
    }, {
      session: input.session,
      projection: { _id: 1, configKey: 1, revision: 1, isCurrent: 1, createdBy: 1, changeReason: 1, createdAt: 1 }
    }).sort({ createdAt: -1, _id: -1 }).skip(input.offset).limit(input.limit).toArray();
  }
}
