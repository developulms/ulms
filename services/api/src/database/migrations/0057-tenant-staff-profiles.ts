import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";
const validator = { $jsonSchema: { bsonType: "object", required: ["_id","tenantId","staffId","displayName","preferredName","workEmail","workPhone","jobTitle","version","lastRequestId","lastCommandHash","createdBy","updatedBy","createdAt","updatedAt"], additionalProperties: false, properties: {
  _id: { bsonType: "string", minLength: 36, maxLength: 36 }, tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
  staffId: { bsonType: "string", minLength: 1, maxLength: 128 }, displayName: { bsonType: "string", minLength: 1, maxLength: 160 },
  preferredName: { bsonType: ["string","null"], maxLength: 160 }, workEmail: { bsonType: ["string","null"], maxLength: 254 },
  workPhone: { bsonType: ["string","null"], maxLength: 40 }, jobTitle: { bsonType: ["string","null"], maxLength: 120 },
  version: { bsonType: "int", minimum: 1 }, lastRequestId: { bsonType: "string", minLength: 1, maxLength: 128 },
  lastCommandHash: { bsonType: "string", pattern: "^[a-f0-9]{64}$" }, createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
  updatedBy: { bsonType: "string", minLength: 1, maxLength: 128 }, createdAt: { bsonType: "date" }, updatedAt: { bsonType: "date" }
} } };
export const tenantStaffProfilesMigration = defineMigration({
  version: "0057", name: "create-tenant-scoped-staff-profiles",
  async up(database: Db) {
    const outbox = await database.listCollections({ name: "outbox_events" }, { nameOnly: false }).next();
    if (!outbox?.options?.validator || outbox.options.validationLevel !== "strict" || outbox.options.validationAction !== "error") throw new Error("Staff profiles migration requires the strict transactional outbox migration first.");
    const existing = await database.listCollections({ name: "tenant_staff_profiles" }, { nameOnly: false }).next();
    if (!existing) await database.createCollection("tenant_staff_profiles", { validator, validationLevel: "strict", validationAction: "error" });
    else if (!existing.options?.validator || !isDeepStrictEqual(existing.options.validator, validator) || existing.options.validationLevel !== "strict" || existing.options.validationAction !== "error") throw new Error("Staff profiles schema drift requires reviewed remediation; existing collection was not modified.");
    const collection = database.collection("tenant_staff_profiles");
    await collection.createIndex({ tenantId: 1, staffId: 1 }, { name: "uq_tenant_staff_profile", unique: true });
    await collection.createIndex({ tenantId: 1, lastRequestId: 1 }, { name: "uq_tenant_staff_profile_request", unique: true });
    await collection.createIndex({ tenantId: 1, updatedAt: -1 }, { name: "ix_tenant_staff_profile_updated" });
  }
});
