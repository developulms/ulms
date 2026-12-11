import { defineMigration } from "./define-migration";

export const academicGradebookAssessmentsMigration = defineMigration({
  version: "0018",
  name: "create-tenant-scoped-academic-gradebook-assessments",
  async up(database) {
    const exists = await database.listCollections({ name: "academic_grade_assessments" }, { nameOnly: true }).hasNext();
    if (!exists) {
      await database.createCollection("academic_grade_assessments", {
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
              publishedAt: { bsonType: "date" }
            }
          }
        },
        validationLevel: "strict",
        validationAction: "error"
      });
    }
    const assessments = database.collection("academic_grade_assessments");
    await assessments.createIndex(
      { tenantId: 1, courseOfferingId: 1, _id: 1 },
      { unique: true, name: "uq_grade_assessment_tenant_offering_id" }
    );
    await assessments.createIndex(
      { tenantId: 1, courseOfferingId: 1, createdAt: -1, _id: 1 },
      { name: "ix_grade_assessment_tenant_offering_created" }
    );
  }
});
