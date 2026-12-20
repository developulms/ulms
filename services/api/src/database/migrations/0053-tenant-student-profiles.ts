import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";
const validator = { $jsonSchema: { bsonType: "object", required: ["_id","tenantId","studentId","status","legalGivenName","legalFamilyName","preferredName","email","phone","dateOfBirth","version","lastRequestId","lastCommandHash","createdBy","updatedBy","createdAt","updatedAt"], additionalProperties: false, properties: {
  _id: { bsonType: "string", minLength: 36, maxLength: 36 }, tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
  studentId: { bsonType: "string", minLength: 1, maxLength: 128 }, status: { enum: ["PENDING","ACTIVE","SUSPENDED","WITHDRAWN"] },
  legalGivenName: { bsonType: "string", minLength: 1, maxLength: 120 }, legalFamilyName: { bsonType: "string", minLength: 1, maxLength: 120 },
  preferredName: { bsonType: ["string","null"], maxLength: 160 }, email: { bsonType: ["string","null"], maxLength: 254 },
  phone: { bsonType: ["string","null"], maxLength: 40 }, dateOfBirth: { bsonType: ["string","null"], pattern: "^\\\\d{4}-\\\\d{2}-\\\\d{2}$" },
  version: { bsonType: "int", minimum: 1 }, lastRequestId: { bsonType: "string", minLength: 1, maxLength: 128 },
  lastCommandHash: { bsonType: "string", pattern: "^[a-f0-9]{64}$" }, createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
  updatedBy: { bsonType: "string", minLength: 1, maxLength: 128 }, createdAt: { bsonType: "date" }, updatedAt: { bsonType: "date" }
} } };
export const tenantStudentProfilesMigration = defineMigration({
  version: "0053", name: "create-tenant-scoped-student-profiles",
  async up(database: Db) {
    const outbox = await database.listCollections({ name: "outbox_events" }, { nameOnly: false }).next();
    if (!outbox?.options?.validator || outbox.options.validationLevel !== "strict" || outbox.options.validationAction !== "error") throw new Error("Student profiles migration requires the strict transactional outbox migration first.");
    const existing = await database.listCollections({ name: "tenant_student_profiles" }, { nameOnly: false }).next();
    if (!existing) await database.createCollection("tenant_student_profiles", { validator, validationLevel: "strict", validationAction: "error" });
    else if (!existing.options?.validator || !isDeepStrictEqual(existing.options.validator, validator) || existing.options.validationLevel !== "strict" || existing.options.validationAction !== "error") throw new Error("Student profiles schema drift requires reviewed remediation; existing collection was not modified.");
    const collection = database.collection("tenant_student_profiles");
    await collection.createIndex({ tenantId: 1, studentId: 1 }, { name: "uq_tenant_student_profile", unique: true });
    await collection.createIndex({ tenantId: 1, lastRequestId: 1 }, { name: "uq_tenant_student_profile_request", unique: true });
    await collection.createIndex({ tenantId: 1, status: 1, updatedAt: -1 }, { name: "ix_tenant_student_profile_status" });
  }
});
