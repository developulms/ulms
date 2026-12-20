import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const libraryCatalogValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "accessionNumber", "title", "creators", "materialType", "subjects", "status", "createdBy", "updatedBy", "createdAt", "updatedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      accessionNumber: { bsonType: "string", minLength: 2, maxLength: 64 },
      title: { bsonType: "string", minLength: 1, maxLength: 240 },
      creators: { bsonType: "array", maxItems: 20, items: { bsonType: "string", minLength: 1, maxLength: 160 } },
      materialType: { enum: ["book", "journal", "thesis", "media", "digital"] },
      isbn: { bsonType: "string", minLength: 10, maxLength: 17 },
      subjects: { bsonType: "array", maxItems: 30, items: { bsonType: "string", minLength: 1, maxLength: 80 } },
      publicationYear: { bsonType: "int", minimum: 1400, maximum: 9999 },
      status: { enum: ["active", "withdrawn"] },
      createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      updatedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" }
    }
  }
};

export const libraryCatalogMigration = defineMigration({
  version: "0056",
  name: "create-tenant-library-catalog",
  async up(database: Db) {
    const outbox = await database.listCollections({ name: "outbox_events" }, { nameOnly: false }).next();
    if (!outbox?.options?.validator || outbox.options.validationLevel !== "strict" || outbox.options.validationAction !== "error") {
      throw new Error("Library catalog migration requires the strict transactional outbox migration first.");
    }
    const existing = await database.listCollections({ name: "library_catalog" }, { nameOnly: false }).next();
    if (!existing) {
      await database.createCollection("library_catalog", {
        validator: libraryCatalogValidator, validationLevel: "strict", validationAction: "error"
      });
    } else if (!existing.options?.validator || !isDeepStrictEqual(existing.options.validator, libraryCatalogValidator) || existing.options.validationLevel !== "strict" || existing.options.validationAction !== "error") {
      throw new Error("Existing library catalog collection does not have strict validation; refusing implicit modification.");
    }
    const collection = database.collection("library_catalog");
    await collection.createIndex({ tenantId: 1, accessionNumber: 1 }, { name: "uq_library_catalog_tenant_accession", unique: true });
    await collection.createIndex({ tenantId: 1, status: 1, title: 1, _id: 1 }, { name: "ix_library_catalog_tenant_title" });
    await collection.createIndex({ tenantId: 1, materialType: 1, status: 1 }, { name: "ix_library_catalog_tenant_material" });
  }
});
