import { defineMigration } from "./define-migration";

export const tenantRegistryMigration = defineMigration({
  version: "0001",
  name: "create-tenant-registry",
  async up(database) {
    const exists = await database.listCollections(
      { name: "tenant_registry" },
      { nameOnly: true }
    ).hasNext();

    if (!exists) {
      await database.createCollection("tenant_registry", {
        validator: {
          $jsonSchema: {
            bsonType: "object",
            required: ["slug", "name", "status", "createdAt", "updatedAt"],
            properties: {
              slug: {
                bsonType: "string",
                minLength: 2,
                maxLength: 80,
                pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$"
              },
              name: { bsonType: "string", minLength: 2, maxLength: 200 },
              status: {
                enum: ["provisioning", "active", "suspended", "archived"]
              },
              createdAt: { bsonType: "date" },
              updatedAt: { bsonType: "date" }
            }
          }
        },
        validationLevel: "strict",
        validationAction: "error"
      });
    }

    const tenants = database.collection("tenant_registry");
    await tenants.createIndex(
      { slug: 1 },
      { unique: true, name: "uq_tenant_registry_slug" }
    );
    await tenants.createIndex(
      { status: 1, createdAt: -1 },
      { name: "ix_tenant_registry_status_created" }
    );
  }
});
