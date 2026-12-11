import { defineMigration } from "./define-migration";

export const institutionalResourceRegistryMigration = defineMigration({
  version: "0020",
  name: "create-tenant-scoped-institutional-resource-registry",
  async up(database) {
    const exists = await database.listCollections({ name: "tenant_resource_registry" }, { nameOnly: true }).hasNext();
    if (!exists) {
      await database.createCollection("tenant_resource_registry", {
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
              resourceType: {
                enum: [
                  "student", "enrollment", "staff", "course_offering",
                  "academic_program", "organization", "department", "faculty"
                ]
              },
              resourceId: { bsonType: "string", minLength: 1, maxLength: 128 },
              displayName: { bsonType: "string", minLength: 1, maxLength: 200 },
              parentResourceType: {
                enum: [
                  "student", "enrollment", "staff", "course_offering",
                  "academic_program", "organization", "department", "faculty"
                ]
              },
              parentResourceId: { bsonType: "string", minLength: 1, maxLength: 128 },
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
    }
    const resources = database.collection("tenant_resource_registry");
    await resources.createIndex(
      { tenantId: 1, resourceType: 1, resourceId: 1 },
      { unique: true, name: "uq_tenant_resource_type_id" }
    );
    await resources.createIndex(
      { tenantId: 1, resourceType: 1, status: 1, displayName: 1, _id: 1 },
      { name: "ix_tenant_resource_type_status_name" }
    );
    await resources.createIndex(
      { tenantId: 1, parentResourceType: 1, parentResourceId: 1, resourceType: 1, status: 1 },
      { name: "ix_tenant_resource_parent_type_status" }
    );
  }
});
