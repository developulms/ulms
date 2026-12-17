import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const nonceValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "ownerId", "messageId", "createdAt", "expiresAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
      ownerId: { bsonType: "string", minLength: 1, maxLength: 128 },
      messageId: { bsonType: "string", minLength: 36, maxLength: 36 },
      createdAt: { bsonType: "date" },
      expiresAt: { bsonType: "date" }
    }
  }
};

async function ensureNonceCollection(database: Db): Promise<void> {
  const exists = await database.listCollections({ name: "agent_tool_request_nonces" }, { nameOnly: true }).hasNext();
  if (!exists) {
    await database.createCollection("agent_tool_request_nonces", {
      validator: nonceValidator,
      validationLevel: "strict",
      validationAction: "error"
    });
    return;
  }
  await database.command({
    collMod: "agent_tool_request_nonces",
    validator: nonceValidator,
    validationLevel: "strict",
    validationAction: "error"
  });
}

export const agentToolRequestNoncesMigration = defineMigration({
  version: "0042",
  name: "create-agent-tool-request-nonces",
  async up(database) {
    await ensureNonceCollection(database);
    await database.collection("agent_tool_request_nonces").createIndex(
      { expiresAt: 1 },
      { name: "ttl_agent_tool_request_nonces", expireAfterSeconds: 0 }
    );
    await database.collection("agent_tool_request_nonces").createIndex(
      { tenantId: 1, ownerId: 1, messageId: 1, createdAt: -1 },
      { name: "ix_agent_tool_request_nonces_message" }
    );
  }
});
