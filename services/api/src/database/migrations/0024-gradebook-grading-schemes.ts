import { defineMigration } from "./define-migration";

export const academicGradebookGradingSchemesMigration = defineMigration({
  version: "0024",
  name: "create-versioned-course-offering-grading-schemes",
  async up(database) {
    const exists = await database.listCollections({ name: "academic_gradebook_grading_schemes" }, { nameOnly: true }).hasNext();
    if (!exists) {
      await database.createCollection("academic_gradebook_grading_schemes", {
        validator: {
          $jsonSchema: {
            bsonType: "object",
            required: ["_id", "tenantId", "courseOfferingId", "version", "name", "bands", "status", "createdBy", "updatedBy", "createdAt", "updatedAt"],
            additionalProperties: false,
            properties: {
              _id: { bsonType: "string", minLength: 1, maxLength: 128 },
              tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
              courseOfferingId: { bsonType: "string", minLength: 1, maxLength: 128 },
              version: { bsonType: ["double", "int", "long", "decimal"], minimum: 1, maximum: 2147483647 },
              name: { bsonType: "string", minLength: 1, maxLength: 120 },
              bands: {
                bsonType: "array", minItems: 2, maxItems: 20,
                items: {
                  bsonType: "object", additionalProperties: false,
                  required: ["grade", "minimumPercentage", "gradePoint"],
                  properties: {
                    grade: { bsonType: "string", minLength: 1, maxLength: 16 },
                    minimumPercentage: { bsonType: ["double", "int", "long", "decimal"], minimum: 0, maximum: 100 },
                    gradePoint: { bsonType: ["double", "int", "long", "decimal"], minimum: 0, maximum: 10 }
                  }
                }
              },
              status: { enum: ["draft", "active", "retired"] },
              createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
              updatedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
              createdAt: { bsonType: "date" },
              updatedAt: { bsonType: "date" },
              activatedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
              activatedAt: { bsonType: "date" },
              retiredBy: { bsonType: "string", minLength: 1, maxLength: 128 },
              retiredAt: { bsonType: "date" }
            }
          }
        },
        validationLevel: "strict",
        validationAction: "error"
      });
    }
    const schemes = database.collection("academic_gradebook_grading_schemes");
    await schemes.createIndex(
      { tenantId: 1, courseOfferingId: 1, version: 1 },
      { unique: true, name: "uq_gradebook_scheme_tenant_offering_version" }
    );
    await schemes.createIndex(
      { tenantId: 1, courseOfferingId: 1, status: 1, version: -1 },
      { name: "ix_gradebook_scheme_tenant_offering_status_version" }
    );
    await schemes.createIndex(
      { tenantId: 1, courseOfferingId: 1 },
      { unique: true, name: "uq_gradebook_scheme_single_active", partialFilterExpression: { status: "active" } }
    );
  }
});
