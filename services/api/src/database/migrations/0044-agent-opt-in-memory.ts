import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const preferenceValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "ownerId", "enabled", "updatedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
      ownerId: { bsonType: "string", minLength: 1, maxLength: 128 },
      enabled: { bsonType: "bool" },
      updatedAt: { bsonType: "date" },
      memoryRevision: { bsonType: "int", minimum: 0 }
    }
  }
};

const memoryValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "ownerId", "content", "category", "createdAt", "expiresAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
      ownerId: { bsonType: "string", minLength: 1, maxLength: 128 },
      content: { bsonType: "string", minLength: 1, maxLength: 2000 },
      category: { enum: ["preference", "profile", "project", "other"] },
      createdAt: { bsonType: "date" },
      expiresAt: { bsonType: "date" }
    }
  }
};

async function ensureCollection(database: Db, name: string, validator: object): Promise<void> {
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

export const agentOptInMemoryMigration = defineMigration({
  version: "0044",
  name: "create-owner-scoped-opt-in-agent-memory",
  async up(database) {
    await ensureCollection(database, "agent_memory_preferences", preferenceValidator);
    await ensureCollection(database, "agent_memories", memoryValidator);
    await database.collection("agent_memory_preferences").createIndex(
      { tenantId: 1, ownerId: 1 },
      { name: "uq_agent_memory_preferences_owner", unique: true }
    );
    await database.collection("agent_memories").createIndex(
      { tenantId: 1, ownerId: 1, createdAt: -1, _id: -1 },
      { name: "ix_agent_memories_owner_timeline" }
    );
    await database.collection("agent_memories").createIndex(
      { expiresAt: 1 },
      { name: "ttl_agent_memories_expiry", expireAfterSeconds: 0 }
    );
  }
});
