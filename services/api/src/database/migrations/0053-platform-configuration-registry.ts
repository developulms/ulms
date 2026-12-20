import { defineMigration } from "./define-migration";

export const platformConfigurationRegistryMigration = defineMigration({
  version: "0053",
  name: "platform-configuration-registry",
  async up(database) {
    const exists = await database.listCollections(
      { name: "platform_configuration_versions" },
      { nameOnly: true }
    ).hasNext();

    if (!exists) {
      await database.createCollection("platform_configuration_versions", {
        validator: {
          $jsonSchema: {
            bsonType: "object",
            required: ["scope", "tenantId", "key", "version", "value", "isCurrent", "actorId", "reason", "createdAt"],
            properties: {
              scope: { enum: ["platform", "tenant"] },
              tenantId: { bsonType: ["string", "null"], minLength: 2, maxLength: 80 },
              key: { bsonType: "string", minLength: 3, maxLength: 160, pattern: "^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$" },
              version: { bsonType: ["int", "long", "double"], minimum: 1, multipleOf: 1 },
              value: { bsonType: "object" },
              isCurrent: { bsonType: "bool" },
              actorId: { bsonType: "string", minLength: 1, maxLength: 256 },
              reason: { bsonType: "string", minLength: 8, maxLength: 500 },
              createdAt: { bsonType: "date" }
            },
            oneOf: [
              { properties: { scope: { enum: ["platform"] }, tenantId: { bsonType: "null" } } },
              { properties: { scope: { enum: ["tenant"] }, tenantId: { bsonType: "string" } } }
            ]
          }
        },
        validationLevel: "strict",
        validationAction: "error"
      });
    }

    const configurations = database.collection("platform_configuration_versions");
    await configurations.createIndex(
      { scope: 1, tenantId: 1, key: 1, version: 1 },
      { unique: true, name: "uq_platform_config_scope_key_version" }
    );
    await configurations.createIndex(
      { scope: 1, tenantId: 1, key: 1, isCurrent: 1 },
      { unique: true, partialFilterExpression: { isCurrent: true }, name: "uq_platform_config_current" }
    );
    await configurations.createIndex(
      { createdAt: -1, _id: -1 },
      { name: "ix_platform_config_created_cursor" }
    );
  }
});
