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
    const exists = await database.listCollections({ name: "tenant_notifications" }, { nameOnly: true }).hasNext();
    if (!exists) {
      await database.createCollection("tenant_notifications", {
        validator: notificationValidator,
        validationLevel: "strict",
        validationAction: "error"
      });
    } else {
      await database.command({
        collMod: "tenant_notifications",
        validator: notificationValidator,
        validationLevel: "strict",
        validationAction: "error"
      });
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
