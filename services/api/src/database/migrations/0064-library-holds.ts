import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const libraryHoldValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "catalogRecordId", "accessionNumber", "title", "borrowerSubjectId",
      "status", "active", "queueEnteredAt", "queueSequence", "pickupExpiresAt", "fulfilledAt", "cancelledAt",
      "createdBy", "updatedBy", "createdAt", "updatedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      catalogRecordId: { bsonType: "string", minLength: 36, maxLength: 36 },
      accessionNumber: { bsonType: "string", minLength: 2, maxLength: 64 },
      title: { bsonType: "string", minLength: 1, maxLength: 240 },
      borrowerSubjectId: { bsonType: "string", minLength: 1, maxLength: 128 },
      status: { enum: ["queued", "ready", "fulfilled", "cancelled", "expired"] },
      active: { bsonType: "bool" },
      queueEnteredAt: { bsonType: "date" },
      queueSequence: { bsonType: "int", minimum: 1 },
      pickupExpiresAt: { bsonType: ["date", "null"] },
      fulfilledAt: { bsonType: ["date", "null"] },
      cancelledAt: { bsonType: ["date", "null"] },
      createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      updatedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" }
    }
  }
};

export const libraryHoldsMigration = defineMigration({
  version: "0064",
  name: "create-tenant-library-reservations-and-holds",
  async up(database: Db) {
    const [outbox, catalog, loans] = await Promise.all([
      database.listCollections({ name: "outbox_events" }, { nameOnly: false }).next(),
      database.listCollections({ name: "library_catalog" }, { nameOnly: false }).next(),
      database.listCollections({ name: "library_loans" }, { nameOnly: false }).next()
    ]);
    if (!outbox?.options?.validator || outbox.options.validationLevel !== "strict" || outbox.options.validationAction !== "error") {
      throw new Error("Library holds migration requires the strict transactional outbox migration first.");
    }
    if (!catalog?.options?.validator || catalog.options.validationLevel !== "strict" || catalog.options.validationAction !== "error") {
      throw new Error("Library holds migration requires the strict library catalog migration first.");
    }
    if (!loans?.options?.validator || loans.options.validationLevel !== "strict" || loans.options.validationAction !== "error") {
      throw new Error("Library holds migration requires the strict library loans migration first.");
    }
    const existing = await database.listCollections({ name: "library_holds" }, { nameOnly: false }).next();
    if (!existing) {
      await database.createCollection("library_holds", {
        validator: libraryHoldValidator, validationLevel: "strict", validationAction: "error"
      });
    } else if (!existing.options?.validator || !isDeepStrictEqual(existing.options.validator, libraryHoldValidator) ||
      existing.options.validationLevel !== "strict" || existing.options.validationAction !== "error") {
      throw new Error("Existing library holds collection does not have strict validation; refusing implicit modification.");
    }
    const collection = database.collection("library_holds");
    await collection.createIndex(
      { tenantId: 1, catalogRecordId: 1, borrowerSubjectId: 1 },
      { name: "uq_library_hold_active_borrower_item", unique: true, partialFilterExpression: { active: true } }
    );
    await collection.createIndex(
      { tenantId: 1, catalogRecordId: 1 },
      { name: "uq_library_hold_ready_item", unique: true, partialFilterExpression: { status: "ready" } }
    );
    await collection.createIndex(
      { tenantId: 1, catalogRecordId: 1, queueSequence: 1 },
      { name: "uq_library_hold_item_queue_sequence", unique: true }
    );
    await collection.createIndex(
      { tenantId: 1, catalogRecordId: 1, status: 1, queueSequence: 1, _id: 1 },
      { name: "ix_library_hold_queue_order" }
    );
    await collection.createIndex(
      { tenantId: 1, borrowerSubjectId: 1, createdAt: -1, _id: 1 },
      { name: "ix_library_hold_borrower_history" }
    );
  }
});
