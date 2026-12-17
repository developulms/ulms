import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const cancelledMessageValidator = {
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
      content: { bsonType: "string", minLength: 1, maxLength: 64000 },
      status: { enum: ["received", "processing", "completed", "failed", "cancelled"] },
      createdAt: { bsonType: "date" },
      executionId: { bsonType: "string", minLength: 36, maxLength: 36 },
      leaseOwner: { bsonType: "string", minLength: 1, maxLength: 256 },
      leaseUntil: { bsonType: "date" },
      cancelledAt: { bsonType: "date" },
      errorCode: { enum: [
        "conversation_unavailable",
        "provider_unconfigured",
        "provider_or_execution_error",
        "cancelled_by_user"
      ] }
    }
  }
};

export const agentMessageCancellationMigration = defineMigration({
  version: "0042",
  name: "allow-audited-agent-message-cancellation",
  async up(database: Db) {
    const exists = await database.listCollections({ name: "agent_messages" }, { nameOnly: true }).hasNext();
    if (!exists) {
      await database.createCollection("agent_messages", {
        validator: cancelledMessageValidator,
        validationLevel: "strict",
        validationAction: "error"
      });
      return;
    }
    await database.command({
      collMod: "agent_messages",
      validator: cancelledMessageValidator,
      validationLevel: "strict",
      validationAction: "error"
    });
  }
});
