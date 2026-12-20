import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const itemValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "courseOfferingId", "contentType", "title", "status", "currentPublishedVersion", "createdBy", "updatedBy", "createdAt", "updatedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      courseOfferingId: { bsonType: "string", minLength: 1, maxLength: 128 },
      contentType: { enum: ["document", "link", "video", "file"] },
      title: { bsonType: "string", minLength: 1, maxLength: 200 },
      status: { enum: ["draft", "published", "archived"] },
      currentPublishedVersion: { bsonType: ["int", "long", "null"], minimum: 1, maximum: 100000 },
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
    required: ["_id", "tenantId", "contentId", "version", "body", "status", "createdBy", "createdAt", "updatedAt", "publishedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      contentId: { bsonType: "string", minLength: 36, maxLength: 36 },
      version: { bsonType: ["int", "long"], minimum: 1, maximum: 100000 },
      body: { bsonType: "string", minLength: 1, maxLength: 20000 },
      resourceUrl: { bsonType: "string", minLength: 9, maxLength: 2048, pattern: "^https://" },
      status: { enum: ["draft", "published", "superseded"] },
      createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
      publishedAt: { bsonType: ["date", "null"] }
    }
  }
};
async function ensureStrictCollection(database: Db, name: string, validator: object) {
  const existing = await database.listCollections({ name }, { nameOnly: false }).next();
  if (!existing) await database.createCollection(name, { validator, validationLevel: "strict", validationAction: "error" });
  else if (!existing.options?.validator || !isDeepStrictEqual(existing.options.validator, validator) ||
      existing.options.validationLevel !== "strict" || existing.options.validationAction !== "error") {
    throw new Error(name + " requires its exact strict schema validator; existing collection was not modified.");
  }
}
export const learningContentMigration = defineMigration({
  version: "0060",
  name: "create-versioned-tenant-learning-content",
  async up(database: Db) {
    const outbox = await database.listCollections({ name: "outbox_events" }, { nameOnly: false }).next();
    if (!outbox?.options?.validator || outbox.options.validationLevel !== "strict" || outbox.options.validationAction !== "error") {
      throw new Error("Learning content migration requires the strict transactional outbox migration first.");
    }
    await ensureStrictCollection(database, "learning_content_items", itemValidator);
    await ensureStrictCollection(database, "learning_content_versions", versionValidator);
    await database.collection("learning_content_items").createIndex(
      { tenantId: 1, courseOfferingId: 1, status: 1, updatedAt: -1, _id: 1 },
      { name: "ix_learning_content_offering_status_updated" }
    );
    await database.collection("learning_content_versions").createIndex(
      { tenantId: 1, contentId: 1, version: 1 },
      { name: "uq_learning_content_version", unique: true }
    );
    await database.collection("learning_content_versions").createIndex(
      { tenantId: 1, contentId: 1, status: 1, version: -1 },
      { name: "ix_learning_content_version_history" }
    );
  }
});
