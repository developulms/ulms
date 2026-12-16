import { defineMigration } from "./define-migration";

/**
 * Migration 0037 introduced a strict additionalProperties:false validator for
 * student identity links but did not explicitly allow MongoDB's generated
 * _id. This follow-up preserves the existing validator and explicitly permits
 * the ObjectId (or legacy string) primary key used by the collection.
 */
const identityLinkValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["tenantId", "subjectId", "studentResourceId", "status", "linkedAt", "linkedBy"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: ["objectId", "string"] },
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      subjectId: { bsonType: "string", minLength: 1, maxLength: 128 },
      studentResourceId: { bsonType: "string", minLength: 1, maxLength: 128 },
      status: { enum: ["ACTIVE", "REVOKED"] },
      linkedAt: { bsonType: "date" },
      linkedBy: { bsonType: "string", minLength: 1, maxLength: 128 }
    }
  }
};

export const studentIdentityLinkGeneratedIdMigration = defineMigration({
  version: "0038",
  name: "allow-generated-id-on-tenant-student-identity-links",
  async up(database) {
    const existing = await database.listCollections(
      { name: "tenant_student_identity_links" },
      { nameOnly: true }
    ).next();
    if (!existing) {
      throw new Error("Student identity-link collection must exist before migration 0038.");
    }
    await database.command({
      collMod: "tenant_student_identity_links",
      validator: identityLinkValidator,
      validationLevel: "strict",
      validationAction: "error"
    });
  }
});
