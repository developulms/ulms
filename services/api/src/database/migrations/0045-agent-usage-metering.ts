import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const usageValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: [
      "_id", "tenantId", "ownerId", "conversationId", "messageId",
      "round", "model", "inputTokens", "outputTokens", "totalTokens",
      "occurredAt", "expiresAt"
    ],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 1, maxLength: 128 },
      tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
      ownerId: { bsonType: "string", minLength: 1, maxLength: 128 },
      conversationId: { bsonType: "string", minLength: 36, maxLength: 128 },
      messageId: { bsonType: "string", minLength: 36, maxLength: 128 },
      round: { bsonType: "int", minimum: 0, maximum: 3 },
      model: { bsonType: "string", minLength: 1, maxLength: 128 },
      providerRequestId: { bsonType: "string", maxLength: 256 },
      inputTokens: { bsonType: "int", minimum: 0, maximum: 2147483647 },
      outputTokens: { bsonType: "int", minimum: 0, maximum: 2147483647 },
      totalTokens: { bsonType: "int", minimum: 0, maximum: 2147483647 },
      occurredAt: { bsonType: "date" },
      expiresAt: { bsonType: "date" }
    }
  }
};

export const agentUsageMeteringMigration = defineMigration({
  version: "0045",
  name: "create-tenant-scoped-agent-usage-ledger",
  async up(database: Db) {
    const exists = await database.listCollections({ name: "agent_usage_events" }, { nameOnly: true }).hasNext();
    if (!exists) {
      await database.createCollection("agent_usage_events", {
        validator: usageValidator,
        validationLevel: "strict",
        validationAction: "error"
      });
    } else {
      await database.command({
        collMod: "agent_usage_events",
        validator: usageValidator,
        validationLevel: "strict",
        validationAction: "error"
      });
    }
    await database.collection("agent_usage_events").createIndex(
      { tenantId: 1, messageId: 1, round: 1 },
      { name: "uq_agent_usage_message_round", unique: true }
    );
    await database.collection("agent_usage_events").createIndex(
      { tenantId: 1, ownerId: 1, occurredAt: -1, _id: -1 },
      { name: "ix_agent_usage_owner_timeline" }
    );
    await database.collection("agent_usage_events").createIndex(
      { expiresAt: 1 },
      { name: "ttl_agent_usage_expiry", expireAfterSeconds: 0 }
    );
  }
});
