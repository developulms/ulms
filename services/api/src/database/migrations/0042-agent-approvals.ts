import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const approvalValidator = {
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
      status: { enum: ["PENDING", "APPROVED", "REJECTED", "CONSUMED", "EXPIRED"] },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
      expiresAt: { bsonType: "date" },
      decidedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      decidedAt: { bsonType: "date" },
      decisionReason: { bsonType: "string", minLength: 1, maxLength: 300 },
    }
  }
};


const consumptionValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "toolId", "payloadDigest", "consumedAt", "consumedBy"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
      toolId: { bsonType: "string", minLength: 2, maxLength: 128, pattern: "^[a-z][a-z0-9_.-]+$" },
      payloadDigest: { bsonType: "string", minLength: 64, maxLength: 64, pattern: "^[a-f0-9]{64}$" },
      consumedAt: { bsonType: "date" },
      consumedBy: { bsonType: "string", minLength: 1, maxLength: 128 }
    }
  }
};

async function ensureConsumptionValidator(database: Db): Promise<void> {
  const exists = await database.listCollections({ name: "agent_approval_consumptions" }, { nameOnly: true }).hasNext();
  if (!exists) {
    await database.createCollection("agent_approval_consumptions", {
      validator: consumptionValidator,
      validationLevel: "strict",
      validationAction: "error"
    });
    return;
  }
  await database.command({
    collMod: "agent_approval_consumptions",
    validator: consumptionValidator,
    validationLevel: "strict",
    validationAction: "error"
  });
}

async function ensureApprovalValidator(database: Db): Promise<void> {
  const exists = await database.listCollections({ name: "agent_approvals" }, { nameOnly: true }).hasNext();
  if (!exists) {
    await database.createCollection("agent_approvals", {
      validator: approvalValidator,
      validationLevel: "strict",
      validationAction: "error"
    });
    return;
  }
  await database.command({
    collMod: "agent_approvals",
    validator: approvalValidator,
    validationLevel: "strict",
    validationAction: "error"
  });
}

export const agentApprovalsMigration = defineMigration({
  version: "0042",
  name: "add-governed-agent-human-approvals",
  async up(database) {
    await ensureApprovalValidator(database);
    await ensureConsumptionValidator(database);
    await database.collection("agent_approval_consumptions").createIndex(
      { tenantId: 1, consumedAt: -1 },
      { name: "ix_agent_approval_consumptions_tenant_time" }
    );
    await database.collection("agent_approvals").createIndex(
      { tenantId: 1, status: 1, expiresAt: 1, createdAt: 1 },
      { name: "ix_agent_approvals_review_queue" }
    );
    await database.collection("agent_approvals").createIndex(
      { tenantId: 1, conversationId: 1, createdAt: -1 },
      { name: "ix_agent_approvals_conversation" }
    );
  }
});
