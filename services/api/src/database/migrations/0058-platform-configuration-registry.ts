import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const configurationValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "scope", "tenantId", "configKey", "revision", "value", "isCurrent", "createdBy", "changeReason", "createdAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      scope: { enum: ["platform", "tenant"] },
      tenantId: { bsonType: ["string", "null"], minLength: 2, maxLength: 128 },
      configKey: { bsonType: "string", minLength: 1, maxLength: 160, pattern: "^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$" },
      revision: { bsonType: "int", minimum: 1 },
      value: { bsonType: "object" },
      isCurrent: { bsonType: "bool" },
      createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      changeReason: { bsonType: "string", minLength: 1, maxLength: 500 },
      createdAt: { bsonType: "date" }
    }
  }
};

export const platformConfigurationRegistryMigration = defineMigration({
  version: "0058",
  name: "create-versioned-platform-configuration-registry",
  async up(database: Db) {
    const outbox = await database.listCollections({ name: "outbox_events" }, { nameOnly: false }).next();
    if (!outbox?.options?.validator || outbox.options.validationLevel !== "strict" || outbox.options.validationAction !== "error") {
      throw new Error("Platform configuration migration requires the strict transactional outbox foundation first.");
    }
    const existing = await database.listCollections({ name: "platform_configurations" }, { nameOnly: false }).next();
    if (!existing) {
      await database.createCollection("platform_configurations", { validator: configurationValidator, validationLevel: "strict", validationAction: "error" });
    } else if (!existing.options?.validator || !isDeepStrictEqual(existing.options.validator, configurationValidator) ||
      existing.options.validationLevel !== "strict" || existing.options.validationAction !== "error") {
      throw new Error("Platform configuration migration requires the exact strict configuration validator; existing collection was not modified.");
    }
    const collection = database.collection("platform_configurations");
    await collection.createIndex({ scope: 1, tenantId: 1, configKey: 1, revision: 1 }, { name: "uq_platform_configuration_revision", unique: true });
    await collection.createIndex({ scope: 1, tenantId: 1, configKey: 1 }, { name: "uq_platform_configuration_current", unique: true, partialFilterExpression: { isCurrent: true } });
    await collection.createIndex({ scope: 1, tenantId: 1, createdAt: -1, _id: -1 }, { name: "ix_platform_configuration_history" });
  }
});
