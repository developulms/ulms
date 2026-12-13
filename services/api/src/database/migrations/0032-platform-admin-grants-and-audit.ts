import { isDeepStrictEqual } from "node:util";
import { defineMigration } from "./define-migration";

const grantValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["actorId", "permission", "status", "validFrom", "validUntil"],
    properties: {
      _id: { bsonType: "objectId" },
      actorId: { bsonType: "string", minLength: 1, maxLength: 256 },
      permission: {
        enum: [
          "tenant.lifecycle.manage", "tenant.configuration.manage", "platform.policy.manage",
          "platform.configuration.manage", "identity.platform_access.manage", "platform.action.approve",
          "platform.grant.manage", "platform.demo_data.manage", "audit.read", "audit.export"
        ]
      },
      status: { enum: ["ACTIVE", "SUSPENDED", "REVOKED"] },
      validFrom: { bsonType: "date" },
      validUntil: { bsonType: "date" },
      grantedBy: { bsonType: "string", minLength: 1, maxLength: 256 },
      grantReference: { bsonType: "string", minLength: 1, maxLength: 128 }
    }
  }
};

const auditValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: [
      "_id", "actorType", "actorId", "action", "resourceType",
      "resourceId", "outcome", "correlationId", "occurredAt"
    ],
    properties: {
      _id: { bsonType: "string", minLength: 1, maxLength: 128 },
      actorType: { bsonType: "string", minLength: 1, maxLength: 64 },
      actorId: { bsonType: "string", minLength: 1, maxLength: 256 },
      action: { bsonType: "string", minLength: 1, maxLength: 128 },
      resourceType: { bsonType: "string", minLength: 1, maxLength: 128 },
      resourceId: { bsonType: "string", minLength: 1, maxLength: 256 },
      outcome: { bsonType: "string", minLength: 1, maxLength: 64 },
      correlationId: { bsonType: "string", minLength: 1, maxLength: 128 },
      occurredAt: { bsonType: "date" },
      schemaVersion: { bsonType: ["int", "long"], enum: [1] },
      eventId: { bsonType: "string", pattern: "^[0-9a-fA-F-]{36}$" },
      operation: { bsonType: "string", minLength: 1, maxLength: 128 },
      targetType: { bsonType: "string", minLength: 1, maxLength: 64 },
      targetId: { bsonType: "string", minLength: 1, maxLength: 256 },
      requestId: { bsonType: "string", minLength: 1, maxLength: 128 },
      integrityHash: { bsonType: "string", pattern: "^[a-f0-9]{64}$" }
    }
  }
};

async function ensureCollection(database: import("mongodb").Db, name: string, validator: object): Promise<void> {
  const existing = await database.listCollections({ name }, { nameOnly: false }).next();
  if (!existing) {
    await database.createCollection(name, { validator, validationLevel: "strict", validationAction: "error" });
    return;
  }
  if (!existing.options?.validator || !isDeepStrictEqual(existing.options.validator, validator) ||
    existing.options?.validationLevel !== "strict" || existing.options?.validationAction !== "error") {
    throw new Error("Platform-admin migration requires the exact strict validator for " + name + ".");
  }
}

async function ensureAuditCollection(database: import("mongodb").Db): Promise<void> {
  const existing = await database.listCollections({ name: "platform_audit_events" }, { nameOnly: false }).next();
  if (!existing) {
    await database.createCollection("platform_audit_events", {
      validator: auditValidator,
      validationLevel: "strict",
      validationAction: "error"
    });
    return;
  }
  // Preserve the established append-only audit document contract while adding
  // optional integrity metadata for new MAC events. Legacy audit rows remain valid.
  await database.command({
    collMod: "platform_audit_events",
    validator: auditValidator,
    validationLevel: "strict",
    validationAction: "error"
  });
}

export const platformAdminGrantInventoryMigration = defineMigration({
  version: "0032",
  name: "create-platform-admin-grants-and-audit-inventory",
  async up(database) {
    await ensureCollection(database, "platform_admin_grants", grantValidator);
    await ensureAuditCollection(database);
    await database.collection("platform_admin_grants").createIndex(
      { actorId: 1, permission: 1 },
      { unique: true, partialFilterExpression: { status: "ACTIVE" }, name: "platform_admin_one_active_grant_per_permission" }
    );
    await database.collection("platform_admin_grants").createIndex(
      { actorId: 1, permission: 1, status: 1, validFrom: 1, validUntil: 1 },
      { name: "platform_admin_grant_lookup" }
    );
    await database.collection("platform_audit_events").createIndex(
      { eventId: 1 },
      { unique: true, name: "uq_platform_audit_event_id", partialFilterExpression: { eventId: { $type: "string" } } }
    );
    await database.collection("platform_audit_events").createIndex(
      { occurredAt: -1, eventId: 1 },
      { name: "ix_platform_audit_event_timeline" }
    );
  }
});
