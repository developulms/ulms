import { defineMigration } from "./define-migration";

const identityLinkValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["tenantId", "subjectId", "studentResourceId", "status", "linkedAt", "linkedBy"],
    additionalProperties: false,
    properties: {
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      subjectId: { bsonType: "string", minLength: 1, maxLength: 128 },
      studentResourceId: { bsonType: "string", minLength: 1, maxLength: 128 },
      status: { enum: ["ACTIVE", "REVOKED"] },
      linkedAt: { bsonType: "date" },
      linkedBy: { bsonType: "string", minLength: 1, maxLength: 128 }
    }
  }
};

export const studentIdentityLinksMigration = defineMigration({
  version: "0037",
  name: "create-tenant-student-identity-links",
  async up(database) {
    const existing = await database.listCollections(
      { name: "tenant_student_identity_links" },
      { nameOnly: true }
    ).next();

    if (!existing) {
      await database.createCollection("tenant_student_identity_links", {
        validator: identityLinkValidator,
        validationLevel: "strict",
        validationAction: "error"
      });
    } else {
      // Reconcile in place; never drop/recreate the collection. collMod
      // preserves existing documents while enforcing the strict schema
      // on every subsequent write.
      await database.command({
        collMod: "tenant_student_identity_links",
        validator: identityLinkValidator,
        validationLevel: "strict",
        validationAction: "error"
      });
    }

    const links = database.collection("tenant_student_identity_links");
    await links.createIndex(
      { tenantId: 1, subjectId: 1, status: 1 },
      {
        name: "uq_tenant_student_identity_active_subject",
        unique: true,
        partialFilterExpression: { status: "ACTIVE" }
      }
    );
    await links.createIndex(
      { tenantId: 1, studentResourceId: 1, status: 1 },
      {
        name: "uq_tenant_student_identity_active_student",
        unique: true,
        partialFilterExpression: { status: "ACTIVE" }
      }
    );
    await links.createIndex(
      { tenantId: 1, subjectId: 1, linkedAt: -1 },
      { name: "ix_tenant_student_identity_subject_history" }
    );
  }
});
