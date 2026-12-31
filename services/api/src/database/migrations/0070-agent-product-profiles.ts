import { defineMigration } from "./define-migration";

const productIds = ["lecturer", "curriculum", "assessment", "admissions", "matching", "essay", "career", "support", "research", "institutional"];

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
      productId: { bsonType: "string", enum: productIds },
      status: { enum: ["active", "archived"] },
      messageCount: { bsonType: "int", minimum: 0 },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" }
    }
  }
};

export const agentProductProfilesMigration = defineMigration({
  version: "0070",
  name: "add-registered-ai-product-profile-to-agent-conversations",
  async up(database) {
    const existing = await database.listCollections({ name: "agent_conversations" }, { nameOnly: true }).next();
    if (!existing) throw new Error("Agent conversations must exist before specialist product profiles can be enabled.");
    await database.command({
      collMod: "agent_conversations",
      validator: conversationValidator,
      validationLevel: "strict",
      validationAction: "error"
    });
    await database.collection("agent_conversations").createIndex(
      { tenantId: 1, ownerId: 1, productId: 1, updatedAt: -1, _id: -1 },
      { name: "ix_agent_conversations_product_timeline" }
    );
  }
});
