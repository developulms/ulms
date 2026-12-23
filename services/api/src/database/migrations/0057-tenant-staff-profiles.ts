import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";
const validator = { $jsonSchema: { bsonType: "object", required: ["_id","tenantId","profileReference","personReference","staffNumber","givenName","familyName","affiliations","effectiveFrom","status","version","proposalHash","createdBy","updatedBy","createdAt","updatedAt"], additionalProperties: false, properties: {
  _id: { bsonType: "string", minLength: 36, maxLength: 36 }, tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
  profileReference: { bsonType: "string", minLength: 1, maxLength: 120 }, personReference: { bsonType: "string", minLength: 1, maxLength: 120 },
  staffNumber: { bsonType: "string", minLength: 1, maxLength: 120 }, givenName: { bsonType: "string", minLength: 1, maxLength: 120 },
  familyName: { bsonType: "string", minLength: 1, maxLength: 120 }, displayName: { bsonType: "string", maxLength: 160 },
  affiliations: { bsonType: "array", minItems: 1, maxItems: 20, items: { bsonType: "object", required: ["organizationReference","type","effectiveFrom"], additionalProperties: false, properties: {
    organizationReference: { bsonType: "string", minLength: 1, maxLength: 120 }, type: { enum: ["faculty","school","department","research_unit","administrative_unit"] },
    effectiveFrom: { bsonType: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" }, effectiveTo: { bsonType: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" }
  } } },
  effectiveFrom: { bsonType: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" }, effectiveTo: { bsonType: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
  status: { enum: ["draft","active","suspended","ended"] }, version: { bsonType: "int", minimum: 1 }, proposalHash: { bsonType: "string", pattern: "^[a-f0-9]{64}$" },
  createdBy: { bsonType: "string", minLength: 1, maxLength: 128 }, updatedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
  approval: { bsonType: "object", required: ["requesterReference","approverReference","approvedAt","authorizationReference","auditReference"], additionalProperties: false, properties: {
    requesterReference: { bsonType: "string", minLength: 1, maxLength: 128 }, approverReference: { bsonType: "string", minLength: 1, maxLength: 128 },
    approvedAt: { bsonType: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" }, authorizationReference: { bsonType: "string", minLength: 1, maxLength: 120 }, auditReference: { bsonType: "string", minLength: 1, maxLength: 120 }
  } },
  createdAt: { bsonType: "date" }, updatedAt: { bsonType: "date" }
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
    await collection.createIndex({ tenantId: 1, profileReference: 1 }, { name: "uq_tenant_staff_profile_reference", unique: true });
    await collection.createIndex({ tenantId: 1, staffNumber: 1 }, { name: "uq_tenant_staff_number", unique: true });
    await collection.createIndex({ tenantId: 1, personReference: 1, status: 1 }, { name: "ix_tenant_staff_person_status" });
    await collection.createIndex({ tenantId: 1, status: 1, updatedAt: -1 }, { name: "ix_tenant_staff_status_updated" });
  }
});
