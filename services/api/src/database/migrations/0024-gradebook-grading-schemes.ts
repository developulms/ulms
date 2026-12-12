import { defineMigration } from "./define-migration";

export const academicGradebookGradingSchemesMigration = defineMigration({
  version: "0024",
  name: "create-versioned-gradebook-grading-schemes",
  async up(database) {
    const exists = await database.listCollections({ name: "academic_gradebook_grading_schemes" }, { nameOnly: true }).hasNext();
    if (!exists) {
      await database.createCollection("academic_gradebook_grading_schemes", {
        validator: {
          $jsonSchema: {
            bsonType: "object",
            required: ["_id", "tenantId", "code", "name", "version", "status", "bands", "createdBy", "createdAt", "updatedAt"],
            properties: {
              _id: { bsonType: "string", minLength: 1, maxLength: 128 },
              tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
              code: { bsonType: "string", minLength: 2, maxLength: 32, pattern: "^[A-Z][A-Z0-9_-]*$" },
              name: { bsonType: "string", minLength: 2, maxLength: 160 },
              version: { bsonType: "int", minimum: 1 },
              status: { enum: ["draft", "active", "retired"] },
              bands: {
                bsonType: "array", minItems: 2, maxItems: 20,
                items: {
                  bsonType: "object",
                  required: ["minimumBasisPoints", "maximumBasisPoints", "grade", "gradePoint"],
                  properties: {
                    minimumBasisPoints: { bsonType: "int", minimum: 0, maximum: 9999 },
                    maximumBasisPoints: { bsonType: "int", minimum: 1, maximum: 10000 },
                    grade: { bsonType: "string", minLength: 1, maxLength: 8 },
                    gradePoint: { bsonType: ["double", "int", "long", "decimal"], minimum: 0, maximum: 10 }
                  }
                }
              },
              createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
              createdAt: { bsonType: "date" },
              updatedAt: { bsonType: "date" },
              activatedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
              activatedAt: { bsonType: "date" },
              effectiveFrom: { bsonType: "date" },
              retiredBy: { bsonType: "string", minLength: 1, maxLength: 128 },
              retiredAt: { bsonType: "date" },
              retirementReason: { bsonType: "string", minLength: 10, maxLength: 2000 }
            }
          }
        },
        validationLevel: "strict",
        validationAction: "error"
      });
    }
    const schemes = database.collection("academic_gradebook_grading_schemes");
    await schemes.createIndex(
      { tenantId: 1, code: 1, version: 1 },
      { unique: true, name: "uq_grade_scheme_tenant_code_version" }
    );
    await schemes.createIndex(
      { tenantId: 1, code: 1, status: 1 },
      { unique: true, name: "uq_grade_scheme_tenant_code_active", partialFilterExpression: { status: "active" } }
    );
    await schemes.createIndex(
      { tenantId: 1, status: 1, code: 1, version: -1 },
      { name: "ix_grade_scheme_tenant_status_code_version" }
    );
  }
});
