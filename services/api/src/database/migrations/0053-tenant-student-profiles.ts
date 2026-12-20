import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const validator = { $jsonSchema: { bsonType: "object", additionalProperties: false,
  required: ["_id", "tenantId", "studentId", "legalGivenName", "legalFamilyName", "preferredName", "email", "phone", "dateOfBirth", "status", "version", "createdBy", "updatedBy", "createdAt", "updatedAt", "lastRequestId", "lastRequestFingerprint"],
  properties: {
    _id: { bsonType: "string", minLength: 36, maxLength: 36 },
    tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
    studentId: { bsonType: "string", minLength: 1, maxLength: 128 },
    legalGivenName: { bsonType: "string", minLength: 1, maxLength: 120 },
    legalFamilyName: { bsonType: "string", minLength: 1, maxLength: 120 },
    preferredName: { bsonType: ["string", "null"], maxLength: 160 },
    email: { bsonType: ["string", "null"], maxLength: 254 },
    phone: { bsonType: ["string", "null"], maxLength: 40 },
    dateOfBirth: { bsonType: ["string", "null"], pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
    status: { enum: ["PENDING", "ACTIVE", "SUSPENDED", "WITHDRAWN"] },
    version: { bsonType: "int", minimum: 1 },
    createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
    updatedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
    createdAt: { bsonType: "date" }, updatedAt: { bsonType: "date" },
    lastRequestId: { bsonType: "string", minLength: 1, maxLength: 128 },
    lastRequestFingerprint: { bsonType: "string", pattern: "^[0-9a-f]{64}$" }
  }
} };
export const tenantStudentProfilesMigration = defineMigration({
  version: "0053", name: "create-tenant-scoped-student-profiles",
  async up(database: Db) {
    const outbox = await database.listCollections({ name: "outbox_events" }, { nameOnly: false }).next();
    if (!outbox?.options?.validator || outbox.options.validationLevel !== "strict" || outbox.options.validationAction !== "error") {
      throw new Error("Student profiles migration requires the strict transactional outbox migration first.");
    }
    const existing = await database.listCollections({ name: "tenant_student_profiles" }, { nameOnly: false }).next();
    if (!existing) await database.createCollection("tenant_student_profiles", { validator, validationLevel: "strict", validationAction: "error" });
    else if (!existing.options?.validator || !isDeepStrictEqual(existing.options.validator, validator) || existing.options.validationLevel !== "strict" || existing.options.validationAction !== "error") {
      throw new Error("Student profile collection schema drift requires reviewed remediation; existing collection was not modified.");
    }
    const collection = database.collection("tenant_student_profiles");
    await collection.createIndex({ tenantId: 1, studentId: 1 }, { unique: true, name: "uq_tenant_student_profile" });
    await collection.createIndex({ tenantId: 1, status: 1, updatedAt: -1 }, { name: "ix_tenant_student_profile_status" });
  }
});
