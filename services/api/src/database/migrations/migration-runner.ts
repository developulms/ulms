import { Injectable, Logger } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { Db, Document } from "mongodb";
import { MongoService } from "../mongo.service";
import { UlmsMigration } from "./migration.types";

interface MigrationRecord extends Document {
  _id: string;
  name: string;
  checksum: string;
  appliedAt: Date;
}

interface MigrationLock extends Document {
  _id: "global";
  ownerId: string;
  leaseUntil: Date;
}

@Injectable()
export class MigrationRunner {
  private readonly logger = new Logger(MigrationRunner.name);

  constructor(private readonly mongo: MongoService) {}

  async runPending(migrations: readonly UlmsMigration[]): Promise<string[]> {
    const ordered = [...migrations].sort((a, b) => a.version.localeCompare(b.version));
    this.validateRegistry(ordered);

    const database = this.mongo.db;
    const records = database.collection<MigrationRecord>("schema_migrations");
    const locks = database.collection<MigrationLock>("schema_migration_locks");
    const ownerId = randomUUID();
    const now = new Date();

    try {
      await locks.updateOne(
        {
          _id: "global",
          $or: [{ leaseUntil: { $lt: now } }, { ownerId }]
        },
        {
          $set: {
            ownerId,
            leaseUntil: new Date(now.getTime() + 30 * 60 * 1000)
          }
        },
        { upsert: true }
      );
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new Error("Another ULMS migration process currently holds the migration lock.");
      }
      throw error;
    }

    const lock = await locks.findOne({ _id: "global", ownerId });
    if (!lock) {
      throw new Error("Unable to acquire the ULMS schema migration lock.");
    }

    const appliedVersions: string[] = [];
    try {
      const existing = await records.find({}).sort({ _id: 1 }).toArray();
      const applied = new Map(existing.map((record) => [record._id, record]));

      for (const migration of ordered) {
        const previous = applied.get(migration.version);
        if (previous) {
          if (previous.checksum !== migration.checksum || previous.name !== migration.name) {
            throw new Error(`Applied migration ${migration.version} has changed; create a new forward migration instead.`);
          }
          continue;
        }

        const renewed = await locks.updateOne(
          { _id: "global", ownerId, leaseUntil: { $gt: new Date() } },
          { $set: { leaseUntil: new Date(Date.now() + 30 * 60 * 1000) } }
        );
        if (renewed.matchedCount !== 1) {
          throw new Error("ULMS schema migration lease expired or was lost; refusing to continue.");
        }
        const record: MigrationRecord = {
          _id: migration.version,
          name: migration.name,
          checksum: migration.checksum,
          appliedAt: new Date()
        };

        if (migration.transactional) {
          await this.mongo.withTransaction(async (session) => {
            await migration.up(database, session);
            await records.insertOne(record, { session });
          });
        } else {
          await migration.up(database);
          await records.insertOne(record);
        }

        appliedVersions.push(migration.version);
        this.logger.log(`Applied migration ${migration.version}: ${migration.name}`);
      }
      return appliedVersions;
    } finally {
      await locks.deleteOne({ _id: "global", ownerId });
    }
  }

  private validateRegistry(migrations: readonly UlmsMigration[]): void {
    const seen = new Set<string>();
    let previous = "";
    for (const migration of migrations) {
      if (!/^\d{4,}$/.test(migration.version) || seen.has(migration.version)) {
        throw new Error(`Invalid or duplicate migration version: ${migration.version}`);
      }
      if (previous && migration.version <= previous) {
        throw new Error("Migration versions must be strictly increasing.");
      }
      if (!migration.name.trim() || !/^[a-f0-9]{64}$/.test(migration.checksum)) {
        throw new Error(`Migration ${migration.version} has invalid name/checksum metadata.`);
      }
      seen.add(migration.version);
      previous = migration.version;
    }
  }
}
