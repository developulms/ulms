import { isDeepStrictEqual } from "node:util";
import { defineMigration } from "./define-migration";

const grantValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["actorId", "permission", "status", "validFrom", "validUntil", "grantedBy", "grantReference"],
    properties: {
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
      grantReference: { bsonType: "string", pattern: "^[0-9a-fA-F-]{36}$" }
    }
  }
};

const auditValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["schemaVersion", "eventId", "occurredAt", "action", "outcome", "integrityHash"],
    properties: {
      schemaVersion: { bsonType: ["int", "long"], enum: [1] },
      eventId: { bsonType: "string", pattern: "^[0-9a-fA-F-]{36}$" },
      occurredAt: { bsonType: "date" },
      action: { enum: ["authentication.succeeded", "authentication.failed", "tenant.membership_selection.failed", "platform.admin_action"] },
      outcome: { enum: ["SUCCESS", "DENIED", "FAILURE"] },
      actorId: { bsonType: "string", minLength: 1, maxLength: 256 },
      reasonCode: { bsonType: "string", maxLength: 128 },
      requestId: { bsonType: "string", minLength: 1, maxLength: 128 },
      operation: { bsonType: "string", minLength: 1, maxLength: 128 },
      targetType: { bsonType: "string", minLength: 1, maxLength: 64 },
      targetId: { bsonType: "string", minLength: 1, maxLength: 256 },
      integrityHash: { bsonType: "string", pattern: "^[a-f0-9]{64}$" }
    }
  }
};

async function ensureCollection(database: import("mongodb").Db, name: string, validator: object): Promise<void> {
  const existing = await database.listCollections({ name }, { nameOnly: false }).next();
  if (!existing) {
    await database.createCollection(name, {
      validator,
      validationLevel: "strict",
      validationAction: "error"
    });
    return;
  }
  if (!existing.options?.validator || !isDeepStrictEqual(existing.options.validator, validator) ||
    existing.options?.validationLevel !== "strict" || existing.options?.validationAction !== "error") {
    throw new Error(`Platform-admin migration requires the exact strict validator for ${name}.`);
  }
}

export const platformAdminGrantInventoryMigration = defineMigration({
  version: "0032",
  name: "create-platform-admin-grants-and-audit-inventory",
  async up(database) {
    await ensureCollection(database, "platform_admin_grants", grantValidator);
    await ensureCollection(database, "platform_audit_events", auditValidator);
    await database.collection("platform_admin_grants").createIndex(
      { grantReference: 1 },
      { unique: true, name: "uq_platform_admin_grant_reference" }
    );
    await database.collection("platform_admin_grants").createIndex(
      { actorId: 1, permission: 1, status: 1, validFrom: 1, validUntil: 1 },
      { name: "ix_platform_admin_active_grant_lookup" }
    );
    await database.collection("platform_audit_events").createIndex(
      { eventId: 1 },
      { unique: true, name: "uq_platform_audit_event_id" }
    );
    await database.collection("platform_audit_events").createIndex(
      { occurredAt: -1, eventId: 1 },
      { name: "ix_platform_audit_event_timeline" }
    );
  }
});
