import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const previousConfigurationValidator = {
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

export const platformConfigurationJsonValueValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "scope", "tenantId", "configKey", "revision", "value", "isCurrent", "createdBy", "changeReason", "createdAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      scope: { enum: ["platform", "tenant"] },
      tenantId: { bsonType: ["string", "null"], minLength: 2, maxLength: 128 },
      configKey: { bsonType: "string", minLength: 1, maxLength: 160, pattern: "^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$" },
      revision: { bsonType: "int", minimum: 1, maximum: 2147483647 },
      value: { bsonType: ["object", "array", "string", "int", "long", "double", "decimal", "bool", "null"] },
      isCurrent: { bsonType: "bool" },
      createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      changeReason: { bsonType: "string", minLength: 1, maxLength: 500 },
      createdAt: { bsonType: "date" }
    },
    oneOf: [
      { properties: { scope: { enum: ["platform"] }, tenantId: { bsonType: "null" } } },
      { properties: { scope: { enum: ["tenant"] }, tenantId: { bsonType: "string", minLength: 2, maxLength: 128 } } }
    ]
  }
};

export const platformConfigurationJsonValueMigration = defineMigration({
  version: "0067",
  name: "align-platform-configuration-persistence-with-json-value-policy",
  async up(database: Db) {
    const outbox = await database.listCollections({ name: "outbox_events" }, { nameOnly: false }).next();
    if (!outbox?.options?.validator || outbox.options.validationLevel !== "strict" ||
        outbox.options.validationAction !== "error") {
      throw new Error("Platform configuration JSON-value migration requires the strict transactional outbox foundation first.");
    }
    const existing = await database.listCollections(
      { name: "platform_configurations" }, { nameOnly: false }
    ).next();
    if (!existing?.options?.validator || existing.options.validationLevel !== "strict" ||
        existing.options.validationAction !== "error") {
      throw new Error("Platform configuration JSON-value migration requires the existing strict registry; no collection was modified.");
    }
    if (isDeepStrictEqual(existing.options.validator, platformConfigurationJsonValueValidator)) return;
    if (!isDeepStrictEqual(existing.options.validator, previousConfigurationValidator)) {
      throw new Error("Platform configuration JSON-value migration detected validator drift; existing collection was not modified.");
    }
    const invalidScopeRecord = await database.collection("platform_configurations").findOne({
      $or: [
        { scope: "platform", tenantId: { $ne: null } },
        { scope: "tenant", tenantId: null }
      ]
    }, { projection: { _id: 1 } });
    if (invalidScopeRecord) {
      throw new Error("Platform configuration JSON-value migration found records with inconsistent platform/tenant scope; existing collection was not modified.");
    }
    await database.command({
      collMod: "platform_configurations",
      validator: platformConfigurationJsonValueValidator,
      validationLevel: "strict",
      validationAction: "error"
    });
  }
});
