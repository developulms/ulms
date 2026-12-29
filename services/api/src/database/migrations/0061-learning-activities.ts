import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const activityValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "courseOfferingId", "activityType", "title", "instructions", "completionMode", "status", "createdBy", "updatedBy", "createdAt", "updatedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      courseOfferingId: { bsonType: "string", minLength: 1, maxLength: 128 },
      activityType: { enum: ["reading", "resource", "video", "task"] },
      title: { bsonType: "string", minLength: 1, maxLength: 200 },
      instructions: { bsonType: "string", minLength: 1, maxLength: 10000 },
      contentId: { bsonType: "string", minLength: 36, maxLength: 36 },
      assignmentId: { bsonType: "string", minLength: 1, maxLength: 128 },
      completionMode: { enum: ["acknowledge", "submission", "none"] },
      opensAt: { bsonType: "date" },
      closesAt: { bsonType: "date" },
      status: { enum: ["draft", "published", "archived"] },
      createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      updatedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" }
    }
  }
};
const completionValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "activityId", "courseOfferingId", "studentResourceId", "completedAt", "completedBy"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      activityId: { bsonType: "string", minLength: 36, maxLength: 36 },
      courseOfferingId: { bsonType: "string", minLength: 1, maxLength: 128 },
      studentResourceId: { bsonType: "string", minLength: 1, maxLength: 128 },
      completedAt: { bsonType: "date" },
      completedBy: { bsonType: "string", minLength: 1, maxLength: 128 }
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
export const learningActivitiesMigration = defineMigration({
  version: "0061",
  name: "create-tenant-learning-activities-and-completions",
  async up(database: Db) {
    const outbox = await database.listCollections({ name: "outbox_events" }, { nameOnly: false }).next();
    if (!outbox?.options?.validator || outbox.options.validationLevel !== "strict" || outbox.options.validationAction !== "error") {
      throw new Error("Learning activities migration requires the strict transactional outbox migration first.");
    }
    await ensureStrictCollection(database, "learning_activities", activityValidator);
    await ensureStrictCollection(database, "learning_activity_completions", completionValidator);
    await database.collection("learning_activities").createIndex(
      { tenantId: 1, courseOfferingId: 1, status: 1, opensAt: 1, _id: 1 },
      { name: "ix_learning_activities_offering_availability" }
    );
    await database.collection("learning_activity_completions").createIndex(
      { tenantId: 1, activityId: 1, studentResourceId: 1 },
      { name: "uq_learning_activity_student_completion", unique: true }
    );
    await database.collection("learning_activity_completions").createIndex(
      { tenantId: 1, studentResourceId: 1, completedAt: -1 },
      { name: "ix_learning_activity_student_history" }
    );
  }
});
