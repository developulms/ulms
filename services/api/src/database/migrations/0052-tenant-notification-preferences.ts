import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const preferencesValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "actorId", "mutedCategories", "updatedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 1, maxLength: 128 },
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      actorId: { bsonType: "string", minLength: 1, maxLength: 128 },
      mutedCategories: {
        bsonType: "array", uniqueItems: true, maxItems: 4,
        items: { enum: ["academic", "finance", "service", "system"] }
      },
      updatedAt: { bsonType: "date" }
    }
  }
};

export const tenantNotificationPreferencesMigration = defineMigration({
  version: "0052",
  name: "create-tenant-notification-preferences",
  async up(database: Db) {
    const existing = await database.listCollections({ name: "tenant_notification_preferences" }, { nameOnly: false }).next();
    if (!existing) {
      await database.createCollection("tenant_notification_preferences", {
        validator: preferencesValidator, validationLevel: "strict", validationAction: "error"
      });
    } else if (!existing.options?.validator ||
      JSON.stringify(existing.options.validator) !== JSON.stringify(preferencesValidator) ||
      existing.options.validationLevel !== "strict" || existing.options.validationAction !== "error") {
      throw new Error("Tenant notification preferences migration requires the exact strict schema validator.");
    }
    await database.collection("tenant_notification_preferences").createIndex(
      { tenantId: 1, actorId: 1 },
      { name: "uq_tenant_notification_preferences_actor", unique: true }
    );
  }
});
