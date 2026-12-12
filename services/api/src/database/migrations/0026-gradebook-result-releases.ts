import { isDeepStrictEqual } from "node:util";
import { defineMigration } from "./define-migration";

const uuidPattern = "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$";
const identifierPattern = "^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$";

const releaseEventValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: [
      "tenantId", "schemaVersion", "releaseEventId", "courseOfferingId", "snapshotId",
      "sourceHash", "eventType", "idempotencyKey", "actorSubjectId", "reason",
      "occurredAt", "integrityHash"
    ],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "objectId" },
      tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
      schemaVersion: { enum: [1] },
      releaseEventId: { bsonType: "string", pattern: uuidPattern },
      courseOfferingId: { bsonType: "string", pattern: identifierPattern },
      snapshotId: { bsonType: "string", pattern: uuidPattern },
      sourceHash: { bsonType: "string", pattern: "^[a-f0-9]{64}$" },
      eventType: { enum: ["RELEASE", "SUPERSEDE", "REVOKE"] },
      previousReleaseEventId: { bsonType: "string", pattern: uuidPattern },
      idempotencyKey: { bsonType: "string", pattern: uuidPattern },
      actorSubjectId: { bsonType: "string", minLength: 1, maxLength: 128 },
      reason: { bsonType: "string", minLength: 5, maxLength: 2000 },
      occurredAt: { bsonType: "date" },
      integrityHash: { bsonType: "string", pattern: "^[a-f0-9]{64}$" }
    }
  }
};

const releaseStateValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["tenantId", "courseOfferingId", "status", "latestEventId", "snapshotId", "sourceHash", "version", "updatedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "objectId" },
      tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
      courseOfferingId: { bsonType: "string", pattern: identifierPattern },
      status: { enum: ["RELEASED", "REVOKED"] },
      latestEventId: { bsonType: "string", pattern: uuidPattern },
      snapshotId: { bsonType: "string", pattern: uuidPattern },
      sourceHash: { bsonType: "string", pattern: "^[a-f0-9]{64}$" },
      version: { bsonType: ["double", "int", "long"], minimum: 1, multipleOf: 1 },
      updatedAt: { bsonType: "date" }
    }
  }
};

const studentIdentityLinkValidator = {
  $and: [
    {
      $jsonSchema: {
        bsonType: "object",
        required: ["tenantId", "subjectId", "studentResourceId", "status", "linkedAt", "linkedBy"],
        additionalProperties: false,
        properties: {
          _id: { bsonType: "objectId" },
          tenantId: { bsonType: "string", minLength: 1, maxLength: 128 },
          subjectId: { bsonType: "string", minLength: 1, maxLength: 128 },
          studentResourceId: { bsonType: "string", pattern: uuidPattern },
          status: { enum: ["ACTIVE", "REVOKED"] },
          linkedAt: { bsonType: "date" },
          linkedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
          revokedAt: { bsonType: "date" },
          revokedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
          revocationReason: { bsonType: "string", minLength: 1, maxLength: 500 }
        }
      }
    },
    {
      $or: [
        { status: "ACTIVE", revokedAt: { $exists: false }, revokedBy: { $exists: false }, revocationReason: { $exists: false } },
        { status: "REVOKED", revokedAt: { $type: "date" }, revokedBy: { $type: "string" }, revocationReason: { $type: "string" } }
      ]
    }
  ]
};

async function ensureStrictCollection(database: Parameters<Parameters<typeof defineMigration>[0]["up"]>[0], name: string, validator: object) {
  const existing = await database.listCollections({ name }, { nameOnly: false }).next();
  if (!existing) {
    await database.createCollection(name, { validator, validationLevel: "strict", validationAction: "error" });
    return;
  }
  if (!existing.options?.validator || !isDeepStrictEqual(existing.options.validator, validator) ||
      existing.options.validationLevel !== "strict" || existing.options.validationAction !== "error") {
    throw new Error("Gradebook release migration requires the exact strict validator for " + name);
  }
}

export const academicGradebookResultReleasesMigration = defineMigration({
  version: "0026",
  name: "create-append-only-gradebook-release-ledger-and-student-identity-links",
  async up(database) {
    await ensureStrictCollection(database, "tenant_course_result_release_events", releaseEventValidator);
    await ensureStrictCollection(database, "tenant_course_result_release_state", releaseStateValidator);
    await ensureStrictCollection(database, "tenant_student_identity_links", studentIdentityLinkValidator);

    const events = database.collection("tenant_course_result_release_events");
    await events.createIndex(
      { tenantId: 1, releaseEventId: 1 },
      { unique: true, name: "uq_course_result_release_event_id" }
    );
    await events.createIndex(
      { tenantId: 1, courseOfferingId: 1, idempotencyKey: 1 },
      { unique: true, name: "uq_course_result_release_idempotency" }
    );
    await events.createIndex(
      { tenantId: 1, courseOfferingId: 1, occurredAt: -1, releaseEventId: -1 },
      { name: "ix_course_result_release_history" }
    );

    const states = database.collection("tenant_course_result_release_state");
    await states.createIndex(
      { tenantId: 1, courseOfferingId: 1 },
      { unique: true, name: "uq_course_result_release_state_offering" }
    );

    const links = database.collection("tenant_student_identity_links");
    await links.createIndex(
      { tenantId: 1, subjectId: 1, status: 1 },
      { unique: true, partialFilterExpression: { status: "ACTIVE" }, name: "uq_tenant_student_identity_subject_active" }
    );
    await links.createIndex(
      { tenantId: 1, studentResourceId: 1, status: 1 },
      { unique: true, partialFilterExpression: { status: "ACTIVE" }, name: "uq_tenant_student_identity_student_active" }
    );
    await links.createIndex(
      { tenantId: 1, studentResourceId: 1, linkedAt: -1 },
      { name: "ix_tenant_student_identity_history" }
    );
  }
});
