import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const notificationValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "recipientSubjectId", "senderSubjectId", "title", "body", "category", "createdAt", "readAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      recipientSubjectId: { bsonType: "string", minLength: 1, maxLength: 128 },
      senderSubjectId: { bsonType: "string", minLength: 1, maxLength: 128 },
      title: { bsonType: "string", minLength: 1, maxLength: 160 },
      body: { bsonType: "string", minLength: 1, maxLength: 4000 },
      category: { enum: ["academic", "finance", "service", "system"] },
      createdAt: { bsonType: "date" },
      readAt: { bsonType: ["date", "null"] }
    }
  }
};

export const tenantNotificationsMigration = defineMigration({
  version: "0051",
  name: "create-tenant-scoped-in-app-notifications",
  async up(database: Db) {
    const outbox = await database.listCollections({ name: "tenant_outbox_events" }, { nameOnly: false }).next();
    if (!outbox?.options?.validator || outbox.options.validationLevel !== "strict" || outbox.options.validationAction !== "error") {
      throw new Error("Tenant notifications migration requires the strict transactional outbox migration first.");
    }

    const existing = await database.listCollections({ name: "tenant_notifications" }, { nameOnly: false }).next();
    if (!existing) {
      await database.createCollection("tenant_notifications", {
        validator: notificationValidator,
        validationLevel: "strict",
        validationAction: "error"
      });
    } else {
      // Do not silently overwrite an existing validator: schema drift requires reviewed remediation.
      if (!existing.options?.validator || !isDeepStrictEqual(existing.options.validator, notificationValidator) ||
        existing.options.validationLevel !== "strict" || existing.options.validationAction !== "error") {
        throw new Error("Tenant notifications migration requires the exact strict notification validator; existing collection was not modified.");
      }
    }

    const collection = database.collection("tenant_notifications");
    await collection.createIndex(
      { tenantId: 1, recipientSubjectId: 1, createdAt: -1, _id: -1 },
      { name: "ix_tenant_notification_inbox" }
    );
    await collection.createIndex(
      { tenantId: 1, recipientSubjectId: 1, readAt: 1 },
      { name: "ix_tenant_notification_unread" }
    );
  }
});
