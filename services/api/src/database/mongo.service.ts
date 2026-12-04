import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { ClientSession, Db, MongoClient } from "mongodb";

export class MongoSessionCleanupError extends Error {
  readonly transactionCommitted = true;

  constructor(readonly cleanupError: unknown) {
    super("MongoDB transaction committed, but session cleanup failed.");
    this.name = "MongoSessionCleanupError";
  }
}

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

  async withTransaction<T>(operation: (session: ClientSession) => Promise<T>): Promise<T> {
    if (!this.client || !this.database) {
      throw new Error("MongoDB is not connected; a transaction cannot be started.");
    }

    const topology = await this.database.admin().command({ hello: 1 }) as { setName?: string; msg?: string };
    if (!topology.setName && topology.msg !== "isdbgrid") {
      throw new Error("ULMS transactional workflows require a MongoDB replica set or sharded cluster.");
    }

    const session = this.client.startSession();
    let transactionFailed = false;
    let transactionError: unknown;
    try {
      let result!: T;
      await session.withTransaction(async () => {
        result = await operation(session);
        return result;
      }, { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
      return result;
    } catch (error) {
      transactionFailed = true;
      transactionError = error;
      throw error;
    } finally {
      try {
        await session.endSession();
      } catch (cleanupError) {
        if (transactionFailed) {
          throw new AggregateError(
            [transactionError, cleanupError],
            "MongoDB transaction failed and session cleanup also failed."
          );
        }
        throw new MongoSessionCleanupError(cleanupError);
      }
    }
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
