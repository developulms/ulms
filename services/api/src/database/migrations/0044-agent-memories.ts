import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const memoryValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: [
      "_id", "tenantId", "ownerId", "title", "content", "category",
      "status", "createdAt", "updatedAt", "expiresAt"
    ],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
      ownerId: { bsonType: "string", minLength: 1, maxLength: 128 },
      title: { bsonType: "string", minLength: 1, maxLength: 80 },
      content: { bsonType: "string", minLength: 1, maxLength: 1200 },
      category: { enum: ["preference", "project_context"] },
      sourceConversationId: { bsonType: "string", minLength: 36, maxLength: 36 },
      status: { enum: ["active"] },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
      expiresAt: { bsonType: "date" }
    }
  }
};

export const agentMemoriesMigration = defineMigration({
  version: "0044",
  name: "create-expiring-tenant-scoped-agent-memories",
  async up(database: Db) {
    const exists = await database.listCollections({ name: "agent_memories" }, { nameOnly: true }).hasNext();
    if (!exists) {
      await database.createCollection("agent_memories", {
        validator: memoryValidator,
        validationLevel: "strict",
        validationAction: "error"
      });
    } else {
      await database.command({
        collMod: "agent_memories",
        validator: memoryValidator,
        validationLevel: "strict",
        validationAction: "error"
      });
    }
    await database.collection("agent_memories").createIndex(
      { tenantId: 1, ownerId: 1, status: 1, expiresAt: 1, updatedAt: -1 },
      { name: "ix_agent_memories_owner_scope" }
    );
    await database.collection("agent_memories").createIndex(
      { expiresAt: 1 },
      { name: "ttl_agent_memories_expiry", expireAfterSeconds: 0 }
    );
  }
});
