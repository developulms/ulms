import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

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
      content: { bsonType: "string", minLength: 1, maxLength: 64000 },
      status: { enum: ["received", "processing", "completed", "failed", "cancelled"] },
      createdAt: { bsonType: "date" },
      executionId: { bsonType: "string", minLength: 36, maxLength: 36 },
      leaseOwner: { bsonType: "string", minLength: 1, maxLength: 256 },
      leaseUntil: { bsonType: "date" },
      errorCode: { enum: ["conversation_unavailable", "provider_unconfigured", "provider_or_execution_error", "cancelled_by_user"] },
      cancelledAt: { bsonType: "date" },
      executionCheckpoint: {
        bsonType: "object",
        required: ["version", "rounds", "updatedAt"],
        additionalProperties: false,
        properties: {
          version: { bsonType: ["int", "long", "double"], enum: [1] },
          rounds: {
            bsonType: "array",
            maxItems: 4,
            items: {
              bsonType: "object",
              required: ["round", "assistantContent", "toolCalls", "toolResults"],
              additionalProperties: false,
              properties: {
                round: { bsonType: ["int", "long", "double"], enum: [0, 1, 2, 3] },
                assistantContent: { bsonType: "string", maxLength: 64000 },
                toolCalls: {
                  bsonType: "array",
                  maxItems: 8,
                  items: {
                    bsonType: "object",
                    required: ["id", "name", "arguments"],
                    additionalProperties: false,
                    properties: {
                      id: { bsonType: "string", minLength: 1, maxLength: 128 },
                      name: { bsonType: "string", minLength: 1, maxLength: 128 },
                      arguments: { bsonType: "string", minLength: 1, maxLength: 16000 }
                    }
                  }
                },
                toolResults: {
                  bsonType: "array",
                  maxItems: 8,
                  items: {
                    bsonType: "object",
                    required: ["toolCallId", "content"],
                    additionalProperties: false,
                    properties: {
                      toolCallId: { bsonType: "string", minLength: 1, maxLength: 128 },
                      content: { bsonType: "string", minLength: 1, maxLength: 6000 }
                    }
                  }
                }
              }
            }
          },
          finalResponse: { bsonType: "string", maxLength: 64000 },
          partialResponse: { bsonType: "string", maxLength: 64000 },
          updatedAt: { bsonType: "date" }
        }
      }
    }
  }
};

export const agentStreamingPartialResponseMigration = defineMigration({
  version: "0048",
  name: "add-agent-streaming-partial-response-checkpoints",
  async up(database: Db) {
    const exists = await database.listCollections({ name: "agent_messages" }, { nameOnly: true }).hasNext();
    if (!exists) throw new Error("The agent_messages collection must exist before applying execution checkpoints.");
    await database.command({
      collMod: "agent_messages",
      validator: messageValidator,
      validationLevel: "strict",
      validationAction: "error"
    });
  }
});
