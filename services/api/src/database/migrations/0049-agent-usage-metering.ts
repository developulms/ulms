import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const usageValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: [
      "_id", "tenantId", "ownerId", "conversationId", "messageId",
      "round", "provider", "model", "usageSource", "createdAt"
    ],
    anyOf: [
      { required: ["inputTokens"] },
      { required: ["outputTokens"] },
      { required: ["totalTokens"] }
    ],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 1, maxLength: 128 },
      tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
      ownerId: { bsonType: "string", minLength: 1, maxLength: 128 },
      conversationId: { bsonType: "string", minLength: 36, maxLength: 36 },
      messageId: { bsonType: "string", minLength: 36, maxLength: 36 },
      round: { bsonType: ["int", "long", "double"], minimum: 0, maximum: 3 },
      provider: { enum: ["openai-compatible"] },
      model: { bsonType: "string", minLength: 1, maxLength: 128 },
      providerRequestId: { bsonType: "string", maxLength: 256 },
      usageSource: { enum: ["provider-reported"] },
      inputTokens: { bsonType: ["int", "long", "double"], minimum: 0, maximum: 1000000000 },
      outputTokens: { bsonType: ["int", "long", "double"], minimum: 0, maximum: 1000000000 },
      totalTokens: { bsonType: ["int", "long", "double"], minimum: 0, maximum: 1000000000 },
      createdAt: { bsonType: "date" }
    }
  }
};

export const agentUsageMeteringMigration = defineMigration({
  version: "0049",
  name: "create-tenant-scoped-agent-usage-metering",
  async up(database: Db) {
    const exists = await database.listCollections({ name: "agent_usage_records" }, { nameOnly: true }).hasNext();
    if (!exists) {
      await database.createCollection("agent_usage_records", {
        validator: usageValidator,
        validationLevel: "strict",
        validationAction: "error"
      });
    } else {
      await database.command({
        collMod: "agent_usage_records",
        validator: usageValidator,
        validationLevel: "strict",
        validationAction: "error"
      });
    }
    await database.collection("agent_usage_records").createIndex(
      { tenantId: 1, messageId: 1, round: 1 },
      { name: "uq_agent_usage_message_round", unique: true }
    );
    await database.collection("agent_usage_records").createIndex(
      { tenantId: 1, ownerId: 1, createdAt: -1 },
      { name: "ix_agent_usage_owner_timeline" }
    );
  }
});
