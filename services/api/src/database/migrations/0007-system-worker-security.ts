import { defineMigration } from "./define-migration";

async function ensureValidatedCollection(
  database: import("mongodb").Db,
  name: string,
  validator: Record<string, unknown>
): Promise<void> {
  const exists = await database.listCollections({ name }, { nameOnly: true }).hasNext();
  if (!exists) {
    await database.createCollection(name, {
      validator,
      validationLevel: "strict",
      validationAction: "error"
    });
    return;
  }
  await database.command({
    collMod: name,
    validator,
    validationLevel: "strict",
    validationAction: "error"
  });
}

export const systemWorkerSecurityMigration = defineMigration({
  version: "0007",
  name: "create-system-worker-security-registry",
  async up(database) {
    await ensureValidatedCollection(database, "platform_system_workers", {
      $jsonSchema: {
        bsonType: "object",
        required: ["_id", "enabled", "permissions", "createdAt", "updatedAt"],
        properties: {
          _id: { bsonType: "string", minLength: 1, maxLength: 128 },
          enabled: { bsonType: "bool" },
          permissions: {
            bsonType: "array",
            minItems: 1,
            maxItems: 100,
            uniqueItems: true,
            items: { bsonType: "string", minLength: 1, maxLength: 128 }
          },
          description: { bsonType: "string", maxLength: 500 },
          createdAt: { bsonType: "date" },
          updatedAt: { bsonType: "date" }
        }
      }
    });

    await ensureValidatedCollection(database, "platform_system_worker_revocations", {
      $jsonSchema: {
        bsonType: "object",
        required: ["_id", "workerId", "revokedAt", "expiresAt", "reason"],
        properties: {
          _id: { bsonType: "string", minLength: 1, maxLength: 128 },
          workerId: { bsonType: "string", minLength: 1, maxLength: 128 },
          revokedAt: { bsonType: "date" },
          expiresAt: { bsonType: "date" },
          reason: { bsonType: "string", minLength: 1, maxLength: 500 }
        }
      }
    });

    await ensureValidatedCollection(database, "platform_audit_events", {
      $jsonSchema: {
        bsonType: "object",
        required: [
          "_id", "actorType", "actorId", "action", "resourceType",
          "resourceId", "outcome", "correlationId", "occurredAt"
        ],
        properties: {
          _id: { bsonType: "string" },
          actorType: { bsonType: "string", minLength: 1, maxLength: 64 },
          actorId: { bsonType: "string", minLength: 1, maxLength: 128 },
          action: { bsonType: "string", minLength: 1, maxLength: 128 },
          resourceType: { bsonType: "string", minLength: 1, maxLength: 128 },
          resourceId: { bsonType: "string", minLength: 1, maxLength: 128 },
          outcome: { bsonType: "string", minLength: 1, maxLength: 64 },
          correlationId: { bsonType: "string", minLength: 1, maxLength: 128 },
          occurredAt: { bsonType: "date" }
        }
      }
    });

    await database.collection("platform_system_workers").createIndex(
      { enabled: 1, updatedAt: -1 },
      { name: "ix_platform_system_workers_enabled_updated" }
    );
    await database.collection("platform_system_worker_revocations").createIndex(
      { expiresAt: 1 },
      { expireAfterSeconds: 0, name: "ttl_platform_system_worker_revocations_expiry" }
    );
    await database.collection("platform_audit_events").createIndex(
      { actorId: 1, occurredAt: -1 },
      { name: "ix_platform_audit_events_actor_time" }
    );
    await database.collection("platform_audit_events").createIndex(
      { correlationId: 1, occurredAt: 1 },
      { name: "ix_platform_audit_events_correlation_time" }
    );
  }
});
