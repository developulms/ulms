import { defineMigration } from "./define-migration";

export const academicProgramsAndCurriculaMigration = defineMigration({
  version: "0028",
  name: "create-versioned-academic-programs-and-curricula",
  async up(database) {
    const programsExists = await database.listCollections({ name: "academic_programs" }, { nameOnly: true }).hasNext();
    if (!programsExists) {
      await database.createCollection("academic_programs", {
        validator: {
          $jsonSchema: {
            bsonType: "object",
            required: [
              "_id", "tenantId", "code", "name", "departmentId", "awardLevel",
              "durationTerms", "status", "version", "curriculumGuardRevision", "createdBy", "updatedBy", "createdAt", "updatedAt"
            ],
            properties: {
              _id: { bsonType: "string", minLength: 1, maxLength: 128 },
              tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
              code: { bsonType: "string", minLength: 2, maxLength: 64, pattern: "^[A-Z0-9][A-Z0-9_-]+$" },
              name: { bsonType: "string", minLength: 2, maxLength: 160 },
              departmentId: { bsonType: "string", minLength: 1, maxLength: 128 },
              awardLevel: { enum: ["certificate", "diploma", "associate", "bachelor", "master", "doctorate", "other"] },
              durationTerms: { bsonType: "int", minimum: 1, maximum: 24 },
              status: { enum: ["draft", "active", "archived"] },
              version: { bsonType: ["int", "long"], minimum: 1 },
              curriculumGuardRevision: { bsonType: ["int", "long"], minimum: 0 },
              createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
              updatedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
              createdAt: { bsonType: "date" },
              updatedAt: { bsonType: "date" }
            },
            additionalProperties: false
          }
        },
        validationLevel: "strict",
        validationAction: "error"
      });
    }
    const programs = database.collection("academic_programs");
    await programs.createIndex(
      { tenantId: 1, code: 1 },
      { unique: true, name: "uq_academic_program_tenant_code" }
    );
    await programs.createIndex(
      { tenantId: 1, status: 1, name: 1, _id: 1 },
      { name: "ix_academic_program_tenant_status_name" }
    );
    await programs.createIndex(
      { tenantId: 1, departmentId: 1, status: 1, _id: 1 },
      { name: "ix_academic_program_department_status" }
    );

    const curriculaExists = await database.listCollections({ name: "academic_curriculum_versions" }, { nameOnly: true }).hasNext();
    if (!curriculaExists) {
      await database.createCollection("academic_curriculum_versions", {
        validator: {
          $jsonSchema: {
            bsonType: "object",
            required: [
              "_id", "tenantId", "programId", "version", "name", "calendarId", "termCode",
              "effectiveTermId", "requirements", "totalCredits", "status", "createdBy",
              "updatedBy", "createdAt", "updatedAt"
            ],
            properties: {
              _id: { bsonType: "string", minLength: 1, maxLength: 128 },
              tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
              programId: { bsonType: "string", minLength: 1, maxLength: 128 },
              version: { bsonType: ["int", "long"], minimum: 1 },
              name: { bsonType: "string", minLength: 2, maxLength: 160 },
              calendarId: { bsonType: "string", minLength: 1, maxLength: 128 },
              termCode: { bsonType: "string", minLength: 1, maxLength: 24, pattern: "^[A-Z0-9_-]+$" },
              effectiveTermId: { bsonType: "string", minLength: 3, maxLength: 128 },
              requirements: {
                bsonType: "array",
                minItems: 1,
                maxItems: 100,
                items: {
                  bsonType: "object",
                  required: ["courseId", "courseCode", "courseTitle", "credits", "requirementType", "termSequence"],
                  properties: {
                    courseId: { bsonType: "string", minLength: 1, maxLength: 128 },
                    courseCode: { bsonType: "string", minLength: 2, maxLength: 64 },
                    courseTitle: { bsonType: "string", minLength: 2, maxLength: 200 },
                    credits: { bsonType: ["double", "int", "long", "decimal"], minimum: 0, exclusiveMinimum: true, maximum: 60 },
                    requirementType: { enum: ["required", "elective"] },
                    termSequence: { bsonType: "int", minimum: 1, maximum: 24 }
                  },
                  additionalProperties: false
                }
              },
              totalCredits: { bsonType: ["double", "int", "long", "decimal"], minimum: 0, exclusiveMinimum: true, maximum: 6000 },
              status: { enum: ["draft", "published", "retired"] },
              createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
              updatedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
              createdAt: { bsonType: "date" },
              updatedAt: { bsonType: "date" },
              publishedAt: { bsonType: "date" },
              publishedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
              retiredAt: { bsonType: "date" },
              retiredBy: { bsonType: "string", minLength: 1, maxLength: 128 },
              retirementReason: { bsonType: "string", minLength: 5, maxLength: 500 }
            },
            additionalProperties: false
          }
        },
        validationLevel: "strict",
        validationAction: "error"
      });
    }
    const curricula = database.collection("academic_curriculum_versions");
    await curricula.createIndex(
      { tenantId: 1, programId: 1, version: 1 },
      { unique: true, name: "uq_academic_curriculum_program_version" }
    );
    await curricula.createIndex(
      { tenantId: 1, programId: 1, status: 1, version: -1 },
      { name: "ix_academic_curriculum_program_status_version" }
    );
    await curricula.createIndex(
      { tenantId: 1, programId: 1 },
      { unique: true, partialFilterExpression: { status: "published" }, name: "uq_academic_curriculum_one_published_per_program" }
    );
  }
});
