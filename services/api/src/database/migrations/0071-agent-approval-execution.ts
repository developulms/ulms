import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const approvalExecutionValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: [
      "_id", "tenantId", "conversationId", "requesterId", "toolId", "summary",
      "payloadDigest", "actionPayload", "status", "createdAt", "updatedAt", "expiresAt"
    ],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
      conversationId: { bsonType: "string", minLength: 36, maxLength: 36 },
      requesterId: { bsonType: "string", minLength: 1, maxLength: 128 },
      toolId: { bsonType: "string", minLength: 2, maxLength: 128, pattern: "^[a-z][a-z0-9_.-]+$" },
      summary: { bsonType: "string", minLength: 1, maxLength: 300 },
      payloadDigest: { bsonType: "string", minLength: 64, maxLength: 64, pattern: "^[a-f0-9]{64}$" },
      actionPayload: { bsonType: "object" },
      status: { enum: ["PENDING", "APPROVED", "REJECTED", "EXPIRED", "EXECUTED"] },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
      expiresAt: { bsonType: "date" },
      decidedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      decidedAt: { bsonType: "date" },
      decisionReason: { bsonType: "string", minLength: 1, maxLength: 300 },
      executedAt: { bsonType: "date" },
      executedResourceId: { bsonType: "string", minLength: 1, maxLength: 128 }
    }
  }
};

async function ensureApprovalExecutionValidator(database: Db): Promise<void> {
  const exists = await database.listCollections({ name: "agent_approvals" }, { nameOnly: true }).hasNext();
  if (!exists) {
    await database.createCollection("agent_approvals", {
      validator: approvalExecutionValidator,
      validationLevel: "strict",
      validationAction: "error"
    });
    return;
  }
  await database.command({
    collMod: "agent_approvals",
    validator: approvalExecutionValidator,
    validationLevel: "strict",
    validationAction: "error"
  });
}

export const agentApprovalExecutionMigration = defineMigration({
  version: "0071",
  name: "add-approved-agent-action-execution-state",
  async up(database) {
    await ensureApprovalExecutionValidator(database);
  }
});
