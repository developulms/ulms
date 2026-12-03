import { Injectable } from "@nestjs/common";
import { Document } from "mongodb";
import { MongoService } from "../database/mongo.service";
import { TenantContextService } from "./tenant-context.service";
import { TenantMongoCollection, TenantOwnedDocument } from "./tenant-mongo-collection";

@Injectable()
export class TenantMongoCollectionFactory {
  constructor(
    private readonly mongo: MongoService,
    private readonly tenantContext: TenantContextService
  ) {}

  forCollection<TSchema extends TenantOwnedDocument>(
    collectionName: string
  ): TenantMongoCollection<TSchema> {
    if (!/^[a-z][a-z0-9_]{1,63}$/.test(collectionName)) {
      throw new Error("Invalid ULMS collection name.");
    }
    const collection = this.mongo.db.collection<TSchema>(collectionName);
    return new TenantMongoCollection<TSchema>(collection, this.tenantContext);
  }
}
