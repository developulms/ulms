import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Db, MongoClient } from "mongodb";

@Injectable()
export class MongoService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MongoService.name);
  private client: MongoClient | null = null;
  private database: Db | null = null;

  async onModuleInit(): Promise<void> {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
      if (process.env.NODE_ENV === "production") {
        throw new Error("MONGODB_URI must be configured in production.");
      }
      this.logger.warn("MongoDB is not configured; database-dependent readiness will remain unavailable.");
      return;
    }

    const maxPoolSize = Number(process.env.MONGODB_MAX_POOL_SIZE ?? 20);
    if (!Number.isInteger(maxPoolSize) || maxPoolSize < 1 || maxPoolSize > 500) {
      throw new Error("MONGODB_MAX_POOL_SIZE must be an integer between 1 and 500.");
    }

    this.client = new MongoClient(uri, {
      appName: "ulms-api",
      maxPoolSize,
      minPoolSize: 0,
      serverSelectionTimeoutMS: 5000
    });

    await this.client.connect();
    this.database = this.client.db(process.env.MONGODB_DATABASE ?? "ulms");
    await this.database.command({ ping: 1 });
    this.logger.log("MongoDB connection established.");
  }

  get db(): Db {
    if (!this.database) {
      throw new Error("MongoDB is not connected. Configure MONGODB_URI before using database services.");
    }
    return this.database;
  }

  get isConnected(): boolean {
    return this.database !== null;
  }

  async ping(): Promise<boolean> {
    if (!this.database) return false;
    await this.database.command({ ping: 1 });
    return true;
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client) {
      await this.client.close();
      this.client = null;
      this.database = null;
      this.logger.log("MongoDB connection closed.");
    }
  }
}
