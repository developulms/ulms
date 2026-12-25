import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const libraryLoanValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "catalogRecordId", "accessionNumber", "title", "borrowerSubjectId", "status",
      "issuedAt", "dueAt", "returnedAt", "renewalCount", "createdBy", "updatedBy", "createdAt", "updatedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      catalogRecordId: { bsonType: "string", minLength: 36, maxLength: 36 },
      accessionNumber: { bsonType: "string", minLength: 2, maxLength: 64 },
      title: { bsonType: "string", minLength: 1, maxLength: 240 },
      borrowerSubjectId: { bsonType: "string", minLength: 1, maxLength: 128 },
      status: { enum: ["active", "returned"] },
      issuedAt: { bsonType: "date" },
      dueAt: { bsonType: "date" },
      returnedAt: { bsonType: ["date", "null"] },
      renewalCount: { bsonType: "int", minimum: 0, maximum: 2 },
      createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      updatedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" }
    }
  }
};

export const libraryLoansMigration = defineMigration({
  version: "0063",
  name: "create-tenant-library-circulation-loans",
  async up(database: Db) {
    const [outbox, catalog] = await Promise.all([
      database.listCollections({ name: "outbox_events" }, { nameOnly: false }).next(),
      database.listCollections({ name: "library_catalog" }, { nameOnly: false }).next()
    ]);
    if (!outbox?.options?.validator || outbox.options.validationLevel !== "strict" || outbox.options.validationAction !== "error") {
      throw new Error("Library loans migration requires the strict transactional outbox migration first.");
    }
    if (!catalog?.options?.validator || catalog.options.validationLevel !== "strict" || catalog.options.validationAction !== "error") {
      throw new Error("Library loans migration requires the strict library catalog migration first.");
    }
    const existing = await database.listCollections({ name: "library_loans" }, { nameOnly: false }).next();
    if (!existing) {
      await database.createCollection("library_loans", {
        validator: libraryLoanValidator, validationLevel: "strict", validationAction: "error"
      });
    } else if (!existing.options?.validator || !isDeepStrictEqual(existing.options.validator, libraryLoanValidator) ||
      existing.options.validationLevel !== "strict" || existing.options.validationAction !== "error") {
      throw new Error("Existing library loans collection does not have strict validation; refusing implicit modification.");
    }
    const collection = database.collection("library_loans");
    await collection.createIndex(
      { tenantId: 1, catalogRecordId: 1 },
      { name: "uq_library_loan_active_catalog_item", unique: true, partialFilterExpression: { status: "active" } }
    );
    await collection.createIndex(
      { tenantId: 1, borrowerSubjectId: 1, issuedAt: -1, _id: 1 },
      { name: "ix_library_loan_tenant_borrower_history" }
    );
    await collection.createIndex(
      { tenantId: 1, status: 1, dueAt: 1 },
      { name: "ix_library_loan_tenant_due_date" }
    );
  }
});
