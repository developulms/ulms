import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { ClientSession, Db, MongoClient } from "mongodb";

@Injectable()
export class AgentWorkerMongoService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AgentWorkerMongoService.name);
  private client: MongoClient | null = null;
  private database: Db | null = null;

  async onModuleInit(): Promise<void> {
    const uri = process.env.AGENT_WORKER_MONGODB_URI;
    if (!uri) {
      this.logger.warn("Agent-worker MongoDB is not configured; autonomous message execution remains unavailable.");
      return;
    }
    const maxPoolSize = Number(process.env.AGENT_WORKER_MONGODB_MAX_POOL_SIZE ?? 5);
    if (!Number.isInteger(maxPoolSize) || maxPoolSize < 1 || maxPoolSize > 20) {
      throw new Error("AGENT_WORKER_MONGODB_MAX_POOL_SIZE must be an integer between 1 and 20.");
    }
    const client = new MongoClient(uri, {
      appName: "ulms-agent-worker",
      maxPoolSize,
      minPoolSize: 0,
      serverSelectionTimeoutMS: 5000
    });
    try {
      await client.connect();
      const database = client.db(process.env.AGENT_WORKER_MONGODB_DATABASE ?? "ulms");
      await database.command({ ping: 1 });
      this.client = client;
      this.database = database;
      this.logger.log("Dedicated agent-worker MongoDB connection established.");
    } catch (error) {
      await client.close().catch(() => undefined);
      throw error;
    }
  }

  get db(): Db {
    if (!this.database) {
      throw new Error("Dedicated agent-worker MongoDB is unavailable. Configure AGENT_WORKER_MONGODB_URI.");
    }
    return this.database;
  }

  get isConnected(): boolean {
    return this.database !== null;
  }

  async withTransaction<T>(operation: (session: ClientSession) => Promise<T>): Promise<T> {
    if (!this.client) throw new Error("Dedicated agent-worker MongoDB is unavailable.");
    const session = this.client.startSession();
    try {
      let result!: T;
      await session.withTransaction(async () => {
        result = await operation(session);
      }, {
        readConcern: { level: "snapshot" },
        writeConcern: { w: "majority" }
      });
      return result;
    } finally {
      await session.endSession();
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.client) return;
    await this.client.close();
    this.client = null;
    this.database = null;
    this.logger.log("Dedicated agent-worker MongoDB connection closed.");
  }
}
