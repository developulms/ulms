import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const threadValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "courseOfferingId", "title", "status", "createdBy", "createdAt", "updatedAt", "lastPostAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      courseOfferingId: { bsonType: "string", minLength: 1, maxLength: 128 },
      title: { bsonType: "string", minLength: 5, maxLength: 200 },
      status: { enum: ["open", "locked", "archived"] },
      createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
      lastPostAt: { bsonType: "date" }
    }
  }
};
const postValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "threadId", "courseOfferingId", "authorSubjectId", "body", "status", "createdAt", "updatedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      threadId: { bsonType: "string", minLength: 36, maxLength: 36 },
      courseOfferingId: { bsonType: "string", minLength: 1, maxLength: 128 },
      authorSubjectId: { bsonType: "string", minLength: 1, maxLength: 128 },
      body: { bsonType: "string", minLength: 1, maxLength: 5000 },
      status: { enum: ["visible", "hidden"] },
      moderationReason: { bsonType: "string", minLength: 5, maxLength: 500 },
      moderatedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      moderatedAt: { bsonType: "date" },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" }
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
export const learningDiscussionsMigration = defineMigration({
  version: "0062",
  name: "create-tenant-learning-discussions",
  async up(database: Db) {
    const outbox = await database.listCollections({ name: "outbox_events" }, { nameOnly: false }).next();
    if (!outbox?.options?.validator || outbox.options.validationLevel !== "strict" || outbox.options.validationAction !== "error") {
      throw new Error("Learning discussions migration requires the strict transactional outbox migration first.");
    }
    await ensureStrictCollection(database, "learning_discussion_threads", threadValidator);
    await ensureStrictCollection(database, "learning_discussion_posts", postValidator);
    await database.collection("learning_discussion_threads").createIndex(
      { tenantId: 1, courseOfferingId: 1, status: 1, lastPostAt: -1, _id: -1 },
      { name: "ix_learning_discussion_threads_offering_activity" }
    );
    await database.collection("learning_discussion_posts").createIndex(
      { tenantId: 1, threadId: 1, status: 1, createdAt: 1, _id: 1 },
      { name: "ix_learning_discussion_posts_thread_timeline" }
    );
  }
});
