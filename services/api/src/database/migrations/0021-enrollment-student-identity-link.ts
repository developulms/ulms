import { defineMigration } from "./define-migration";

const RESOURCE_TYPES = [
  "student", "enrollment", "staff", "course_offering",
  "academic_program", "organization", "department", "faculty"
] as const;

export const enrollmentStudentIdentityLinkMigration = defineMigration({
  version: "0021",
  name: "add-explicit-enrollment-student-identity-link",
  async up(database) {
    await database.command({
      collMod: "tenant_resource_registry",
      validator: {
        $jsonSchema: {
          bsonType: "object",
          required: [
            "_id", "tenantId", "resourceType", "resourceId", "displayName",
            "status", "createdBy", "createdAt", "updatedAt"
          ],
          properties: {
            _id: { bsonType: "string", minLength: 1, maxLength: 128 },
            tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
            resourceType: { enum: RESOURCE_TYPES },
            resourceId: { bsonType: "string", minLength: 1, maxLength: 128 },
            displayName: { bsonType: "string", minLength: 1, maxLength: 200 },
            parentResourceType: { enum: RESOURCE_TYPES },
            parentResourceId: { bsonType: "string", minLength: 1, maxLength: 128 },
            studentResourceId: { bsonType: "string", minLength: 1, maxLength: 128 },
            status: { enum: ["active", "archived"] },
            createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
            createdAt: { bsonType: "date" },
            updatedAt: { bsonType: "date" }
          }
        }
      },
      validationLevel: "strict",
      validationAction: "error"
    });
    await database.collection("tenant_resource_registry").createIndex(
      { tenantId: 1, resourceType: 1, studentResourceId: 1, status: 1 },
      { name: "ix_tenant_enrollment_student_identity", partialFilterExpression: { resourceType: "enrollment" } }
    );
  }
});
