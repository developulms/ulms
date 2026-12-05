import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Db, MongoClient } from "mongodb";

/**
 * Dedicated database boundary for privileged system-worker operations.
 *
 * This client never falls back to MONGODB_URI. Its credentials must belong to
 * the least-privilege ulmsSystemWorker database role, never the API identity.
 */
@Injectable()
export class SystemWorkerMongoService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SystemWorkerMongoService.name);
  private client: MongoClient | null = null;
  private database: Db | null = null;

  async onModuleInit(): Promise<void> {
    const uri = process.env.SYSTEM_WORKER_MONGODB_URI;
    if (!uri) {
      this.logger.warn("System-worker MongoDB is not configured; privileged worker operations remain unavailable.");
      return;
    }

    const maxPoolSize = Number(process.env.SYSTEM_WORKER_MONGODB_MAX_POOL_SIZE ?? 5);
    if (!Number.isInteger(maxPoolSize) || maxPoolSize < 1 || maxPoolSize > 50) {
      throw new Error("SYSTEM_WORKER_MONGODB_MAX_POOL_SIZE must be an integer between 1 and 50.");
    }

    const client = new MongoClient(uri, {
      appName: "ulms-system-worker",
      maxPoolSize,
      minPoolSize: 0,
      serverSelectionTimeoutMS: 5000
    });

    try {
      await client.connect();
      const database = client.db(process.env.SYSTEM_WORKER_MONGODB_DATABASE ?? "ulms");
      await database.command({ ping: 1 });
      this.client = client;
      this.database = database;
      this.logger.log("Dedicated system-worker MongoDB connection established.");
    } catch (error) {
      await client.close().catch(() => undefined);
      throw error;
    }
  }

  get db(): Db {
    if (!this.database) {
      throw new Error("Dedicated system-worker MongoDB is unavailable. Configure SYSTEM_WORKER_MONGODB_URI.");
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
    if (!this.client) return;
    await this.client.close();
    this.client = null;
    this.database = null;
    this.logger.log("Dedicated system-worker MongoDB connection closed.");
  }
}
