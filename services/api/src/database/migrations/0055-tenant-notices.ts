import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const noticeValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "title", "body", "status", "scheduledAt", "publishedAt", "withdrawnAt", "createdBy", "updatedBy", "createdAt", "updatedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      title: { bsonType: "string", minLength: 3, maxLength: 160 },
      body: { bsonType: "string", minLength: 1, maxLength: 8000 },
      status: { enum: ["draft", "scheduled", "published", "withdrawn"] },
      scheduledAt: { bsonType: ["date", "null"] },
      publishedAt: { bsonType: ["date", "null"] },
      withdrawnAt: { bsonType: ["date", "null"] },
      createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      updatedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" }
    }
  }
};

export const tenantNoticesMigration = defineMigration({
  version: "0055",
  name: "create-tenant-scoped-notice-authoring",
  async up(database: Db) {
    const outbox = await database.listCollections({ name: "outbox_events" }, { nameOnly: false }).next();
    if (!outbox?.options?.validator || outbox.options.validationLevel !== "strict" || outbox.options.validationAction !== "error") {
      throw new Error("Tenant notices migration requires the strict transactional outbox migration first.");
    }
    const existing = await database.listCollections({ name: "tenant_notices" }, { nameOnly: false }).next();
    if (!existing) {
      await database.createCollection("tenant_notices", {
        validator: noticeValidator, validationLevel: "strict", validationAction: "error"
      });
    } else if (!existing.options?.validator || !isDeepStrictEqual(existing.options.validator, noticeValidator) ||
      existing.options.validationLevel !== "strict" || existing.options.validationAction !== "error") {
      throw new Error("Tenant notices migration requires the exact strict schema validator; existing collection was not modified.");
    }
    const collection = database.collection("tenant_notices");
    await collection.createIndex(
      { tenantId: 1, status: 1, updatedAt: -1, _id: -1 },
      { name: "ix_tenant_notices_status_updated" }
    );
    await collection.createIndex(
      { tenantId: 1, status: 1, scheduledAt: 1 },
      { name: "ix_tenant_notices_due_schedule" }
    );
  }
});
