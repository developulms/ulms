import { defineMigration } from "./define-migration";

export const academicGradebookResultReleasesMigration = defineMigration({
  version: "0026",
  name: "create-tenant-scoped-student-gradebook-result-releases",
  async up(database) {
    const exists = await database.listCollections({ name: "academic_gradebook_result_releases" }, { nameOnly: true }).hasNext();
    if (!exists) {
      await database.createCollection("academic_gradebook_result_releases", {
        validator: {
          $jsonSchema: {
            bsonType: "object",
            required: [
              "_id", "tenantId", "releaseEventId", "releaseVersion", "snapshotId",
              "courseOfferingId", "enrollmentId", "studentResourceId", "status",
              "releasedBy", "releasedAt", "reason", "createdAt", "updatedAt"
            ],
            additionalProperties: false,
            properties: {
              _id: { bsonType: "string", minLength: 1, maxLength: 128 },
              tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
              releaseEventId: { bsonType: "string", minLength: 1, maxLength: 128 },
              releaseVersion: { bsonType: ["double", "int", "long"], minimum: 1, multipleOf: 1 },
              snapshotId: { bsonType: "string", minLength: 1, maxLength: 128 },
              courseOfferingId: { bsonType: "string", minLength: 1, maxLength: 128 },
              enrollmentId: { bsonType: "string", minLength: 1, maxLength: 128 },
              studentResourceId: { bsonType: "string", minLength: 1, maxLength: 128 },
              status: { enum: ["released", "superseded", "revoked"] },
              releasedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
              releasedAt: { bsonType: "date" },
              reason: { bsonType: "string", minLength: 10, maxLength: 500 },
              createdAt: { bsonType: "date" },
              updatedAt: { bsonType: "date" },
              supersededAt: { bsonType: "date" },
              supersededByReleaseEventId: { bsonType: "string", minLength: 1, maxLength: 128 },
              revokedAt: { bsonType: "date" },
              revokedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
              revocationReason: { bsonType: "string", minLength: 10, maxLength: 500 }
            }
          }
        },
        validationLevel: "strict",
        validationAction: "error"
      });
    }
    const releases = database.collection("academic_gradebook_result_releases");
    await releases.createIndex(
      { tenantId: 1, releaseEventId: 1, studentResourceId: 1 },
      { unique: true, name: "uq_gradebook_result_release_event_student" }
    );
    await releases.createIndex(
      { tenantId: 1, studentResourceId: 1, status: 1, releasedAt: -1, releaseEventId: -1 },
      { name: "ix_gradebook_student_released_result_history" }
    );
    await releases.createIndex(
      { tenantId: 1, courseOfferingId: 1, studentResourceId: 1, releaseVersion: 1 },
      { unique: true, name: "uq_gradebook_result_release_student_version" }
    );
  }
});
