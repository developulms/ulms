import { isDeepStrictEqual } from "node:util";
import type { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const schemeValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "assignmentId", "courseOfferingId", "maximumPoints", "passPercentage", "createdBy", "createdAt", "updatedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
      assignmentId: { bsonType: "string", minLength: 1, maxLength: 128 },
      courseOfferingId: { bsonType: "string", minLength: 1, maxLength: 128 },
      maximumPoints: { bsonType: ["double", "int", "long", "decimal"], minimum: 1, maximum: 100000 },
      passPercentage: { bsonType: ["double", "int", "long", "decimal"], minimum: 0, maximum: 100 },
      createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" }
    }
  }
};

const gradeValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "assignmentId", "submissionId", "courseOfferingId", "studentResourceId", "score", "maximumPoints", "percentage", "outcome", "feedback", "gradedBy", "gradedAt", "createdAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
      assignmentId: { bsonType: "string", minLength: 1, maxLength: 128 },
      submissionId: { bsonType: "string", minLength: 1, maxLength: 128 },
      courseOfferingId: { bsonType: "string", minLength: 1, maxLength: 128 },
      studentResourceId: { bsonType: "string", minLength: 1, maxLength: 128 },
      score: { bsonType: ["double", "int", "long", "decimal"], minimum: 0, maximum: 100000 },
      maximumPoints: { bsonType: ["double", "int", "long", "decimal"], minimum: 1, maximum: 100000 },
      percentage: { bsonType: ["double", "int", "long", "decimal"], minimum: 0, maximum: 100 },
      outcome: { enum: ["pass", "not_pass"] },
      feedback: { bsonType: "string", minLength: 1, maxLength: 5000 },
      gradedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      gradedAt: { bsonType: "date" },
      createdAt: { bsonType: "date" }
    }
  }
};

async function ensureStrictCollection(database: Db, name: string, validator: object) {
  const existing = await database.listCollections({ name }, { nameOnly: false }).next();
  if (!existing) {
    await database.createCollection(name, { validator, validationLevel: "strict", validationAction: "error" });
  } else if (!existing.options?.validator || !isDeepStrictEqual(existing.options.validator, validator) ||
    existing.options.validationLevel !== "strict" || existing.options.validationAction !== "error") {
    throw new Error(name + " requires its exact strict schema validator; existing collection was not modified.");
  }
}

export const learningAssignmentGradebooksMigration = defineMigration({
  version: "0059",
  name: "create-tenant-learning-assignment-gradebooks",
  async up(database: Db) {
    const assignments = await database.listCollections({ name: "learning_assignments" }, { nameOnly: false }).next();
    const submissions = await database.listCollections({ name: "learning_submissions" }, { nameOnly: false }).next();
    if (!assignments?.options?.validator || assignments.options.validationLevel !== "strict" ||
        assignments.options.validationAction !== "error" || !submissions?.options?.validator ||
        submissions.options.validationLevel !== "strict" || submissions.options.validationAction !== "error") {
      throw new Error("Learning gradebook migration requires strict assignment and submission collections first.");
    }
    await ensureStrictCollection(database, "learning_assignment_gradebook_schemes", schemeValidator);
    await ensureStrictCollection(database, "learning_assignment_gradebook_entries", gradeValidator);
    await database.collection("learning_assignment_gradebook_schemes").createIndex(
      { tenantId: 1, assignmentId: 1 }, { name: "uq_learning_assignment_gradebook_scheme", unique: true }
    );
    await database.collection("learning_assignment_gradebook_entries").createIndex(
      { tenantId: 1, submissionId: 1 }, { name: "uq_learning_assignment_grade_entry", unique: true }
    );
    await database.collection("learning_assignment_gradebook_entries").createIndex(
      { tenantId: 1, assignmentId: 1, gradedAt: -1, _id: 1 }, { name: "ix_learning_assignment_gradebook_history" }
    );
    await database.collection("learning_assignment_gradebook_entries").createIndex(
      { tenantId: 1, courseOfferingId: 1, outcome: 1 }, { name: "ix_learning_assignment_gradebook_outcomes" }
    );
  }
});
