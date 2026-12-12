import { defineMigration } from "./define-migration";

export const academicGradebookModerationHistoryMigration = defineMigration({
  version: "0023",
  name: "create-immutable-gradebook-moderation-history",
  async up(database) {
    const exists = await database.listCollections({ name: "academic_grade_assessment_moderation_history" }, { nameOnly: true }).hasNext();
    if (!exists) {
      await database.createCollection("academic_grade_assessment_moderation_history", {
        validator: {
          $jsonSchema: {
            bsonType: "object",
            required: [
              "_id", "tenantId", "courseOfferingId", "assessmentId", "decision",
              "fromStatus", "toStatus", "actorSubjectId", "submittedBy", "createdAt"
            ],
            properties: {
              _id: { bsonType: "string", minLength: 1, maxLength: 128 },
              tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
              courseOfferingId: { bsonType: "string", minLength: 1, maxLength: 128 },
              assessmentId: { bsonType: "string", minLength: 1, maxLength: 128 },
              decision: { enum: ["approved", "returned", "reopened"] },
              fromStatus: { enum: ["submitted", "rejected"] },
              toStatus: { enum: ["approved", "rejected", "open"] },
              actorSubjectId: { bsonType: "string", minLength: 1, maxLength: 128 },
              submittedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
              note: { bsonType: "string", maxLength: 2000 },
              createdAt: { bsonType: "date" }
            }
          }
        },
        validationLevel: "strict",
        validationAction: "error"
      });
    }
    const history = database.collection("academic_grade_assessment_moderation_history");
    await history.createIndex(
      { tenantId: 1, assessmentId: 1, _id: 1 },
      { unique: true, name: "uq_grade_moderation_tenant_assessment_event" }
    );
    await history.createIndex(
      { tenantId: 1, courseOfferingId: 1, assessmentId: 1, createdAt: 1 },
      { name: "ix_grade_moderation_tenant_offering_assessment_history" }
    );
  }
});
