import { defineMigration } from "./define-migration";

const conversationValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "ownerId", "title", "status", "messageCount", "createdAt", "updatedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
      ownerId: { bsonType: "string", minLength: 1, maxLength: 128 },
      title: { bsonType: "string", minLength: 1, maxLength: 120 },
      status: { enum: ["active", "archived"] },
      messageCount: { bsonType: "int", minimum: 0 },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" }
    }
  }
};

const messageValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "conversationId", "ownerId", "role", "content", "status", "createdAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
      conversationId: { bsonType: "string", minLength: 36, maxLength: 36 },
      ownerId: { bsonType: "string", minLength: 1, maxLength: 128 },
      role: { enum: ["user", "assistant", "tool"] },
      content: { bsonType: "string", minLength: 1, maxLength: 16000 },
      status: { enum: ["received", "processing", "completed", "failed"] },
      createdAt: { bsonType: "date" }
    }
  }
};

async function ensureCollection(database: Parameters<Parameters<typeof defineMigration>[0]["up"]>[0], name: string, validator: object) {
  const existing = await database.listCollections({ name }, { nameOnly: true }).next();
  if (!existing) {
    await database.createCollection(name, {
      validator,
      validationLevel: "strict",
      validationAction: "error"
    });
  } else {
    await database.command({
      collMod: name,
      validator,
      validationLevel: "strict",
      validationAction: "error"
    });
  }
}

export const agentConversationsMigration = defineMigration({
  version: "0040",
  name: "create-tenant-scoped-agent-conversations-and-messages",
  async up(database) {
    await ensureCollection(database, "agent_conversations", conversationValidator);
    await ensureCollection(database, "agent_messages", messageValidator);

    await database.collection("agent_conversations").createIndex(
      { tenantId: 1, ownerId: 1, status: 1, updatedAt: -1, _id: -1 },
      { name: "ix_agent_conversations_owner_timeline" }
    );
    await database.collection("agent_messages").createIndex(
      { tenantId: 1, conversationId: 1, ownerId: 1, createdAt: 1, _id: 1 },
      { name: "ix_agent_messages_conversation_timeline" }
    );
    await database.collection("agent_messages").createIndex(
      { tenantId: 1, _id: 1 },
      { name: "uq_agent_messages_tenant_id", unique: true }
    );
  }
});
