import { defineMigration } from "./define-migration";

const approvalValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["approvalId", "action", "datasetId", "status", "requestedBy", "requestedAt", "expiresAt"],
    properties: {
      _id: { bsonType: "objectId" },
      approvalId: { bsonType: "string", pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$" },
      action: { enum: ["create", "enable", "disable", "hide", "unhide", "remove"] },
      datasetId: { bsonType: "string", pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$" },
      status: { enum: ["PENDING", "APPROVED", "REJECTED", "EXPIRED", "EXECUTED"] },
      requestedBy: { bsonType: "string", minLength: 1, maxLength: 256 },
      requestedAt: { bsonType: "date" },
      expiresAt: { bsonType: "date" },
      decidedBy: { bsonType: "string", minLength: 1, maxLength: 256 },
      decidedAt: { bsonType: "date" },
      decision: { enum: ["APPROVED", "REJECTED"] },
      executedBy: { bsonType: "string", minLength: 1, maxLength: 256 },
      executedAt: { bsonType: "date" },
      dataset: {
        bsonType: "object",
        required: ["datasetId", "name", "description", "environment", "records"],
        properties: {
          datasetId: { bsonType: "string", pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$" },
          name: { bsonType: "string", minLength: 1, maxLength: 120 },
          description: { bsonType: "string", maxLength: 500 },
          environment: { enum: ["TEST", "SANDBOX"] },
          records: {
            bsonType: "array", minItems: 1, maxItems: 500,
            items: {
              bsonType: "object",
              required: ["fixtureId", "entityType", "demoOnly", "displayName", "attributes"],
              properties: {
                fixtureId: { bsonType: "string", pattern: "^demo-[a-z0-9-]{2,59}$" },
                entityType: { enum: ["institution", "student", "course", "enrolment"] },
                demoOnly: { enum: [true] },
                displayName: { bsonType: "string", minLength: 1, maxLength: 160 },
                attributes: {
                  bsonType: "object",
                  additionalProperties: { bsonType: ["string", "int", "long", "double", "bool"] }
                }
              }
            }
          }
        }
      }
    }
  }
};

export const platformDemoDataApprovalsMigration = defineMigration({
  version: "0035",
  name: "create-platform-demo-data-approval-workflow",
  async up(database) {
    const existing = await database.listCollections(
      { name: "platform_demo_data_approvals" }, { nameOnly: false }
    ).next();
    if (!existing) {
      await database.createCollection("platform_demo_data_approvals", {
        validator: approvalValidator, validationLevel: "strict", validationAction: "error"
      });
    } else {
      await database.command({
        collMod: "platform_demo_data_approvals",
        validator: approvalValidator, validationLevel: "strict", validationAction: "error"
      });
    }
    await database.collection("platform_demo_data_approvals").createIndex(
      { approvalId: 1 }, { unique: true, name: "uq_platform_demo_data_approval_id" }
    );
    await database.collection("platform_demo_data_approvals").createIndex(
      { status: 1, expiresAt: 1, requestedAt: -1 }, { name: "ix_platform_demo_data_approval_queue" }
    );
    await database.collection("platform_demo_data_approvals").createIndex(
      { requestedBy: 1, requestedAt: -1 }, { name: "ix_platform_demo_data_approval_requester" }
    );
  }
});
