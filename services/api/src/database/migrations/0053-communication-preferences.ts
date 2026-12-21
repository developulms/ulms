import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const preferenceValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "subjectId", "schemaVersion", "preferences", "updatedAt", "updatedBy"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 3, maxLength: 300 },
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      subjectId: { bsonType: "string", minLength: 1, maxLength: 128 },
      schemaVersion: { enum: [1] },
      preferences: {
        bsonType: "object",
        required: ["academic", "finance", "service", "system"],
        additionalProperties: false,
        properties: {
          academic: { bsonType: "object", required: ["inApp", "email", "push"], additionalProperties: false, properties: { inApp: { bsonType: "bool" }, email: { bsonType: "bool" }, push: { bsonType: "bool" } } },
          finance: { bsonType: "object", required: ["inApp", "email", "push"], additionalProperties: false, properties: { inApp: { bsonType: "bool" }, email: { bsonType: "bool" }, push: { bsonType: "bool" } } },
          service: { bsonType: "object", required: ["inApp", "email", "push"], additionalProperties: false, properties: { inApp: { bsonType: "bool" }, email: { bsonType: "bool" }, push: { bsonType: "bool" } } },
          system: { bsonType: "object", required: ["inApp", "email", "push"], additionalProperties: false, properties: { inApp: { bsonType: "bool", enum: [true] }, email: { bsonType: "bool" }, push: { bsonType: "bool" } } }
        }
      },
      updatedAt: { bsonType: "date" },
      updatedBy: { bsonType: "string", minLength: 1, maxLength: 128 }
    }
  }
};

export const communicationPreferencesMigration = defineMigration({
  version: "0053",
  name: "create-tenant-communication-preferences",
  async up(database: Db) {
    const outbox = await database.listCollections({ name: "outbox_events" }, { nameOnly: false }).next();
    if (!outbox?.options?.validator || outbox.options.validationLevel !== "strict" || outbox.options.validationAction !== "error") {
      throw new Error("Communication preferences migration requires the strict transactional outbox migration first.");
    }
    const existing = await database.listCollections({ name: "tenant_communication_preferences" }, { nameOnly: false }).next();
    if (!existing) {
      await database.createCollection("tenant_communication_preferences", {
        validator: preferenceValidator, validationLevel: "strict", validationAction: "error"
      });
    } else if (!existing.options?.validator || !isDeepStrictEqual(existing.options.validator, preferenceValidator) ||
      existing.options.validationLevel !== "strict" || existing.options.validationAction !== "error") {
      throw new Error("Communication preferences migration requires the exact strict validator; existing collection was not modified.");
    }
    await database.collection("tenant_communication_preferences").createIndex(
      { tenantId: 1, subjectId: 1 }, { name: "ux_tenant_communication_preferences_subject", unique: true }
    );
  }
});
