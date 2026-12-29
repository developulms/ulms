import { defineMigration } from "./define-migration";

export const academicGradebookScoreHistoryMigration = defineMigration({
  version: "0060",
  name: "create-append-only-tenant-grade-entry-history",
  async up(database) {
    const exists = await database.listCollections({ name: "academic_grade_assessment_score_history" }, { nameOnly: true }).hasNext();
    if (!exists) {
      await database.createCollection("academic_grade_assessment_score_history", {
        validator: {
          $jsonSchema: {
            bsonType: "object",
            additionalProperties: false,
            required: ["_id", "tenantId", "courseOfferingId", "assessmentId", "enrollmentId", "scoreEntryId", "revision", "previousScore", "score", "actorSubjectId", "occurredAt"],
            properties: {
              _id: { bsonType: "string", minLength: 1, maxLength: 128 },
              tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
              courseOfferingId: { bsonType: "string", minLength: 1, maxLength: 128 },
              assessmentId: { bsonType: "string", minLength: 1, maxLength: 128 },
              enrollmentId: { bsonType: "string", minLength: 1, maxLength: 128 },
              scoreEntryId: { bsonType: "string", minLength: 1, maxLength: 128 },
              revision: { bsonType: ["int", "long"], minimum: 1 },
              previousScore: { bsonType: ["double", "int", "long", "decimal", "null"], minimum: 0 },
              score: { bsonType: ["double", "int", "long", "decimal"], minimum: 0 },
              actorSubjectId: { bsonType: "string", minLength: 1, maxLength: 128 },
              occurredAt: { bsonType: "date" }
            }
          }
        },
        validationLevel: "strict",
        validationAction: "error"
      });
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
