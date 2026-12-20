import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const templateValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "code", "name", "locale", "status", "currentPublishedVersion", "createdBy", "updatedBy", "createdAt", "updatedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      code: { bsonType: "string", minLength: 2, maxLength: 64 },
      name: { bsonType: "string", minLength: 1, maxLength: 120 },
      locale: { bsonType: "string", minLength: 2, maxLength: 6 },
      status: { enum: ["active", "retired"] },
      currentPublishedVersion: { bsonType: ["double", "int", "long", "decimal", "null"], minimum: 1, maximum: 10000 },
      createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      updatedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" }
    }
  }
};

const versionValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "templateId", "version", "subject", "body", "variables", "status", "createdBy", "createdAt", "updatedAt", "publishedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      templateId: { bsonType: "string", minLength: 36, maxLength: 36 },
      version: { bsonType: ["double", "int", "long", "decimal"], minimum: 1, maximum: 10000 },
      subject: { bsonType: "string", minLength: 1, maxLength: 200 },
      body: { bsonType: "string", minLength: 1, maxLength: 8000 },
      variables: { bsonType: "array", maxItems: 50, uniqueItems: true, items: { bsonType: "string", minLength: 1, maxLength: 64 } },
      status: { enum: ["draft", "published"] },
      createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
      publishedAt: { bsonType: ["date", "null"] }
    }
  }
};

async function ensureStrictCollection(database: Db, name: string, validator: Record<string, unknown>) {
  const existing = await database.listCollections({ name }, { nameOnly: false }).next();
  if (!existing) {
    await database.createCollection(name, { validator, validationLevel: "strict", validationAction: "error" });
  } else if (!existing.options?.validator || !isDeepStrictEqual(existing.options.validator, validator) ||
    existing.options.validationLevel !== "strict" || existing.options.validationAction !== "error") {
    throw new Error(name + " requires its exact strict schema validator; existing collection was not modified.");
  }
}

export const tenantCommunicationTemplatesMigration = defineMigration({
  version: "0058",
  name: "create-versioned-tenant-communication-templates",
  async up(database: Db) {
    const outbox = await database.listCollections({ name: "outbox_events" }, { nameOnly: false }).next();
    if (!outbox?.options?.validator || outbox.options.validationLevel !== "strict" || outbox.options.validationAction !== "error") {
      throw new Error("Communication template migration requires the strict transactional outbox migration first.");
    }
    await ensureStrictCollection(database, "tenant_communication_templates", templateValidator);
    await ensureStrictCollection(database, "tenant_communication_template_versions", versionValidator);
    await database.collection("tenant_communication_templates").createIndex(
      { tenantId: 1, code: 1, locale: 1 }, { name: "uq_tenant_communication_template_code_locale", unique: true }
    );
    await database.collection("tenant_communication_templates").createIndex(
      { tenantId: 1, status: 1, name: 1 }, { name: "ix_tenant_communication_templates_status_name" }
    );
    await database.collection("tenant_communication_template_versions").createIndex(
      { tenantId: 1, templateId: 1, version: 1 }, { name: "uq_tenant_communication_template_version", unique: true }
    );
    await database.collection("tenant_communication_template_versions").createIndex(
      { tenantId: 1, templateId: 1, version: -1 }, { name: "ix_tenant_communication_template_versions_history" }
    );
  }
});
