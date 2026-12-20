import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const audienceSegmentValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "name", "description", "roles", "status", "createdBy", "updatedBy", "createdAt", "updatedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      name: { bsonType: "string", minLength: 2, maxLength: 100 },
      description: { bsonType: "string", maxLength: 500 },
      roles: { bsonType: "array", minItems: 1, maxItems: 8, uniqueItems: true, items: { enum: ["student", "instructor", "faculty", "staff", "administrator", "librarian", "finance", "registrar"] } },
      status: { enum: ["active", "archived"] },
      createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      updatedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" }
    }
  }
};

export const tenantAudienceSegmentsMigration = defineMigration({
  version: "0057",
  name: "create-tenant-audience-segments",
  async up(database: Db) {
    const outbox = await database.listCollections({ name: "outbox_events" }, { nameOnly: false }).next();
    if (!outbox?.options?.validator || outbox.options.validationLevel !== "strict" || outbox.options.validationAction !== "error") {
      throw new Error("Audience segments migration requires the strict transactional outbox migration first.");
    }
    const existing = await database.listCollections({ name: "tenant_audience_segments" }, { nameOnly: false }).next();
    if (!existing) {
      await database.createCollection("tenant_audience_segments", {
        validator: audienceSegmentValidator, validationLevel: "strict", validationAction: "error"
      });
    } else if (!existing.options?.validator || !isDeepStrictEqual(existing.options.validator, audienceSegmentValidator) ||
      existing.options.validationLevel !== "strict" || existing.options.validationAction !== "error") {
      throw new Error("Audience segments migration requires the exact strict schema validator; existing collection was not modified.");
    }
    await database.collection("tenant_audience_segments").createIndex(
      { tenantId: 1, name: 1 },
      { name: "uq_tenant_audience_segment_name", unique: true, collation: { locale: "en", strength: 2 } }
    );
    await database.collection("tenant_audience_segments").createIndex(
      { tenantId: 1, status: 1, name: 1, _id: 1 },
      { name: "ix_tenant_audience_segments_active" }
    );
  }
});
