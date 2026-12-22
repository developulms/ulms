import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const validator = { $jsonSchema: { bsonType: "object", additionalProperties: false,
  required: ["_id", "tenantId", "title", "body", "visibility", "audience", "status", "version", "createdBy", "createdAt", "updatedAt", "publishAt", "publishedAt", "withdrawnAt"],
  properties: {
    _id: { bsonType: "string", minLength: 36, maxLength: 36 }, tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
    title: { bsonType: "string", minLength: 1, maxLength: 180 }, body: { bsonType: "string", minLength: 1, maxLength: 20000 },
    visibility: { enum: ["INTERNAL", "PUBLIC"] }, status: { enum: ["DRAFT", "SCHEDULED", "PUBLISHED", "WITHDRAWN"] },
    version: { bsonType: "int", minimum: 1 }, createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
    createdAt: { bsonType: "date" }, updatedAt: { bsonType: "date" }, publishAt: { bsonType: ["date", "null"] },
    publishedAt: { bsonType: ["date", "null"] }, withdrawnAt: { bsonType: ["date", "null"] },
    audience: { bsonType: "array", minItems: 1, maxItems: 100, items: { bsonType: "object", additionalProperties: false,
      required: ["kind", "tenantId"], properties: { kind: { enum: ["TENANT", "ROLE", "COHORT", "USER", "DEPARTMENT", "CAMPUS"] },
        tenantId: { bsonType: "string", minLength: 2, maxLength: 128 }, targetId: { bsonType: "string", minLength: 1, maxLength: 128 } } } }
  }
} };
export const tenantAnnouncementsMigration = defineMigration({
  version: "0055", name: "create-tenant-scoped-announcements",
  async up(database: Db) {
    const outbox = await database.listCollections({ name: "outbox_events" }, { nameOnly: false }).next();
    if (!outbox?.options?.validator || outbox.options.validationLevel !== "strict" || outbox.options.validationAction !== "error") {
      throw new Error("Announcements migration requires the strict transactional outbox migration first.");
    }
    const existing = await database.listCollections({ name: "tenant_announcements" }, { nameOnly: false }).next();
    if (!existing) await database.createCollection("tenant_announcements", { validator, validationLevel: "strict", validationAction: "error" });
    else if (!existing.options?.validator || !isDeepStrictEqual(existing.options.validator, validator) || existing.options.validationLevel !== "strict" || existing.options.validationAction !== "error") {
      throw new Error("Announcements collection schema drift requires reviewed remediation; existing collection was not modified.");
    }
    const collection = database.collection("tenant_announcements");
    await collection.createIndex({ tenantId: 1, status: 1, updatedAt: -1 }, { name: "ix_tenant_announcement_status" });
    await collection.createIndex({ tenantId: 1, createdBy: 1, createdAt: -1 }, { name: "ix_tenant_announcement_author" });
    await collection.createIndex({ tenantId: 1, status: 1, publishAt: 1 }, { name: "ix_tenant_announcement_due" });
  }
});
