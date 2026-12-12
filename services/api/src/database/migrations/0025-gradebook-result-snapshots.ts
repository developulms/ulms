import { defineMigration } from "./define-migration";

export const academicGradebookResultSnapshotsMigration = defineMigration({
  version: "0025",
  name: "create-immutable-gradebook-result-snapshots",
  async up(database) {
    const exists = await database.listCollections({ name: "academic_gradebook_result_snapshots" }, { nameOnly: true }).hasNext();
    if (!exists) {
      await database.createCollection("academic_gradebook_result_snapshots", {
        validator: {
          $jsonSchema: {
            bsonType: "object",
            required: [
              "_id", "tenantId", "snapshotId", "courseOfferingId", "assessmentIds",
              "assessmentCount", "gradingScheme", "items", "createdBy", "createdAt", "sourceHash"
            ],
            additionalProperties: false,
            properties: {
              _id: { bsonType: "string", minLength: 1, maxLength: 128 },
              tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
              snapshotId: { bsonType: "string", minLength: 1, maxLength: 128 },
              courseOfferingId: { bsonType: "string", minLength: 1, maxLength: 128 },
              assessmentIds: {
                bsonType: "array", minItems: 1, maxItems: 100, uniqueItems: true,
                items: { bsonType: "string", minLength: 1, maxLength: 128 }
              },
              assessmentCount: { bsonType: ["double", "int", "long"], minimum: 1, maximum: 100, multipleOf: 1 },
              gradingScheme: {
                bsonType: ["object", "null"],
                required: ["gradingSchemeId", "version", "name", "bands"],
                additionalProperties: false,
                properties: {
                  gradingSchemeId: { bsonType: "string", minLength: 1, maxLength: 128 },
                  version: { bsonType: ["double", "int", "long"], minimum: 1, multipleOf: 1 },
                  name: { bsonType: "string", minLength: 1, maxLength: 120 },
                  bands: {
                    bsonType: "array", minItems: 2, maxItems: 20,
                    items: {
                      bsonType: "object", required: ["grade", "minimumPercentage", "gradePoint"],
                      additionalProperties: false,
                      properties: {
                        grade: { bsonType: "string", minLength: 1, maxLength: 16 },
                        minimumPercentage: { bsonType: ["double", "int", "long", "decimal"], minimum: 0, maximum: 100 },
                        gradePoint: { bsonType: ["double", "int", "long", "decimal"], minimum: 0, maximum: 10 }
                      }
                    }
                  }
                }
              },
              items: {
                bsonType: "array", minItems: 1, maxItems: 200,
                items: {
                  bsonType: "object", required: ["enrollmentId", "weightedPercentage"],
                  additionalProperties: false,
                  properties: {
                    enrollmentId: { bsonType: "string", minLength: 1, maxLength: 128 },
                    weightedPercentage: { bsonType: ["double", "int", "long", "decimal"], minimum: 0, maximum: 100 },
                    grade: { bsonType: "string", minLength: 1, maxLength: 16 },
                    gradePoint: { bsonType: ["double", "int", "long", "decimal"], minimum: 0, maximum: 10 }
                  }
                }
              },
              createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
              createdAt: { bsonType: "date" },
              sourceHash: { bsonType: "string", pattern: "^[a-f0-9]{64}$" }
            }
          }
        },
        validationLevel: "strict",
        validationAction: "error"
      });
    }
    const snapshots = database.collection("academic_gradebook_result_snapshots");
    await snapshots.createIndex(
      { tenantId: 1, snapshotId: 1 },
      { unique: true, name: "uq_gradebook_result_snapshot_tenant_id" }
    );
    await snapshots.createIndex(
      { tenantId: 1, courseOfferingId: 1, createdAt: -1, snapshotId: -1 },
      { name: "ix_gradebook_result_snapshot_history" }
    );
  }
});
