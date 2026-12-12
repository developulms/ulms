import { defineMigration } from "./define-migration";

export const academicGradebookDraftScoreEntriesMigration = defineMigration({
  version: "0022",
  name: "create-tenant-scoped-gradebook-draft-score-entries",
  async up(database) {
    await database.command({
      collMod: "academic_grade_assessments",
      validator: {
        $jsonSchema: {
          bsonType: "object",
          required: [
            "_id", "tenantId", "courseOfferingId", "name", "maxScore",
            "weightPercentage", "status", "createdBy", "updatedBy", "createdAt", "updatedAt"
          ],
          properties: {
            _id: { bsonType: "string", minLength: 1, maxLength: 128 },
            tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
            courseOfferingId: { bsonType: "string", minLength: 1, maxLength: 128 },
            name: { bsonType: "string", minLength: 1, maxLength: 160 },
            description: { bsonType: "string", maxLength: 2000 },
            maxScore: { bsonType: ["double", "int", "long", "decimal"], minimum: 0.0000001 },
            weightPercentage: { bsonType: ["double", "int", "long", "decimal"], minimum: 0, maximum: 100 },
            dueAt: { bsonType: "date" },
            status: { enum: ["draft", "open", "submitted", "approved", "rejected", "published"] },
            createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
            updatedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
            createdAt: { bsonType: "date" },
            updatedAt: { bsonType: "date" },
            submittedBy: { bsonType: "string", maxLength: 128 },
            submittedAt: { bsonType: "date" },
            moderatedBy: { bsonType: "string", maxLength: 128 },
            moderatedAt: { bsonType: "date" },
            moderationNote: { bsonType: "string", maxLength: 2000 },
            publishedBy: { bsonType: "string", maxLength: 128 },
            publishedAt: { bsonType: "date" },
            scoreWriteGuardRevision: { bsonType: ["int", "long"], minimum: 0 }
          }
        }
      },
      validationLevel: "strict",
      validationAction: "error"
    });

    const exists = await database.listCollections({ name: "academic_grade_assessment_entries" }, { nameOnly: true }).hasNext();
    if (!exists) {
      await database.createCollection("academic_grade_assessment_entries", {
        validator: {
          $jsonSchema: {
            bsonType: "object",
            required: [
              "_id", "tenantId", "courseOfferingId", "assessmentId", "enrollmentId",
              "score", "status", "revision", "createdBy", "updatedBy", "createdAt", "updatedAt"
            ],
            properties: {
              _id: { bsonType: "string", minLength: 1, maxLength: 128 },
              tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
              courseOfferingId: { bsonType: "string", minLength: 1, maxLength: 128 },
              assessmentId: { bsonType: "string", minLength: 1, maxLength: 128 },
              enrollmentId: { bsonType: "string", minLength: 1, maxLength: 128 },
              score: { bsonType: ["double", "int", "long", "decimal"], minimum: 0 },
              status: { enum: ["draft"] },
              revision: { bsonType: ["int", "long"], minimum: 1 },
              createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
              updatedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
              createdAt: { bsonType: "date" },
              updatedAt: { bsonType: "date" }
            }
          }
        },
        validationLevel: "strict",
        validationAction: "error"
      });
    }
    const entries = database.collection("academic_grade_assessment_entries");
    await entries.createIndex(
      { tenantId: 1, assessmentId: 1, enrollmentId: 1 },
      { unique: true, name: "uq_grade_entry_tenant_assessment_enrollment" }
    );
    await entries.createIndex(
      { tenantId: 1, courseOfferingId: 1, assessmentId: 1, enrollmentId: 1 },
      { name: "ix_grade_entry_tenant_offering_assessment_enrollment" }
    );
  }
});
