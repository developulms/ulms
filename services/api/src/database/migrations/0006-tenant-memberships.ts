import { defineMigration } from "./define-migration";

export const tenantMembershipsMigration = defineMigration({
  version: "0006",
  name: "create-tenant-memberships",
  async up(database) {
    const exists = await database.listCollections(
      { name: "tenant_memberships" },
      { nameOnly: true }
    ).hasNext();

    if (!exists) {
      await database.createCollection("tenant_memberships", {
        validator: {
          $jsonSchema: {
            bsonType: "object",
            required: [
              "tenantId",
              "subjectId",
              "status",
              "roles",
              "permissions",
              "createdAt",
              "updatedAt"
            ],
            properties: {
              tenantId: {
                bsonType: "string",
                minLength: 2,
                maxLength: 128
              },
              subjectId: {
                bsonType: "string",
                minLength: 1,
                maxLength: 128
              },
              status: {
                enum: ["active", "suspended", "revoked"]
              },
              roles: {
                bsonType: "array",
                maxItems: 500,
                items: { bsonType: "string", minLength: 1, maxLength: 128 }
              },
              permissions: {
                bsonType: "array",
                maxItems: 500,
                items: { bsonType: "string", minLength: 1, maxLength: 128 }
              },
              attributes: { bsonType: "object" },
              createdAt: { bsonType: "date" },
              updatedAt: { bsonType: "date" }
            }
          }
        },
        validationLevel: "strict",
        validationAction: "error"
      });
    }

    const memberships = database.collection("tenant_memberships");
    await memberships.createIndex(
      { tenantId: 1, subjectId: 1 },
      { unique: true, name: "uq_tenant_memberships_tenant_subject" }
    );
    await memberships.createIndex(
      { subjectId: 1, status: 1, tenantId: 1 },
      { name: "ix_tenant_memberships_subject_status_tenant" }
    );
  }
});
