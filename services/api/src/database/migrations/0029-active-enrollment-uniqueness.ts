import { defineMigration } from "./define-migration";

export const activeEnrollmentUniquenessMigration = defineMigration({
  version: "0029",
  name: "enforce-one-active-enrollment-per-student-offering",
  async up(database) {
    const resources = database.collection("tenant_resource_registry");
    await resources.createIndex(
      { tenantId: 1, parentResourceType: 1, parentResourceId: 1, studentResourceId: 1 },
      {
        unique: true,
        partialFilterExpression: {
          resourceType: "enrollment",
          status: "active",
          studentResourceId: { $type: "string" }
        },
        name: "uq_active_enrollment_student_offering"
      }
    );
  }
});
