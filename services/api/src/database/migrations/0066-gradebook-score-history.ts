import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const scoreHistoryValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: [
      "_id", "tenantId", "courseOfferingId", "assessmentId", "enrollmentId",
      "scoreEntryId", "revision", "previousScore", "score", "actorSubjectId", "occurredAt"
    ],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      courseOfferingId: { bsonType: "string", minLength: 1, maxLength: 128 },
      assessmentId: { bsonType: "string", minLength: 1, maxLength: 128 },
      enrollmentId: { bsonType: "string", minLength: 1, maxLength: 128 },
      scoreEntryId: { bsonType: "string", minLength: 36, maxLength: 36 },
      revision: { bsonType: ["int", "long"], minimum: 1 },
      previousScore: { bsonType: ["double", "int", "long", "decimal", "null"], minimum: 0 },
      score: { bsonType: ["double", "int", "long", "decimal"], minimum: 0 },
      actorSubjectId: { bsonType: "string", minLength: 1, maxLength: 128 },
      occurredAt: { bsonType: "date" }
    }
  }
};

export const academicGradebookScoreHistoryMigration = defineMigration({
  version: "0066",
  name: "create-append-only-tenant-grade-entry-history",
  async up(database: Db) {
    const existing = await database.listCollections(
      { name: "academic_grade_assessment_score_history" },
      { nameOnly: false }
    ).next();
    if (!existing) {
      await database.createCollection("academic_grade_assessment_score_history", {
        validator: scoreHistoryValidator,
        validationLevel: "strict",
        validationAction: "error"
      });
    } else if (!existing.options?.validator ||
      !isDeepStrictEqual(existing.options.validator, scoreHistoryValidator) ||
      existing.options.validationLevel !== "strict" ||
      existing.options.validationAction !== "error") {
      throw new Error("Score history requires the exact strict schema validator; existing collection was not modified.");
    }
    const history = database.collection("academic_grade_assessment_score_history");
    await history.createIndex(
      { tenantId: 1, assessmentId: 1, enrollmentId: 1, revision: 1 },
      { unique: true, name: "uq_grade_score_history_tenant_assessment_enrollment_revision" }
    );
    await history.createIndex(
      { tenantId: 1, courseOfferingId: 1, assessmentId: 1, enrollmentId: 1, occurredAt: -1 },
      { name: "ix_grade_score_history_tenant_offering_assessment_enrollment_time" }
    );
  }
});
