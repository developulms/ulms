import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const policyValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "id", "effect", "action", "resourceType", "status", "validFrom", "validUntil", "version", "createdAt", "createdBy", "updatedAt", "updatedBy"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 3, maxLength: 257 },
      tenantId: { bsonType: "string", pattern: "^[A-Za-z0-9][A-Za-z0-9._:-]{1,127}$" },
      id: { bsonType: "string", pattern: "^[A-Za-z0-9][A-Za-z0-9._:-]{1,127}$" },
      effect: { enum: ["ALLOW", "DENY"] },
      action: { bsonType: "string", pattern: "^[a-z][a-z0-9]*(?:[._:-][a-z0-9]+)*$", maxLength: 128 },
      resourceType: { bsonType: "string", pattern: "^[a-z][a-z0-9]*(?:[._:-][a-z0-9]+)*$", maxLength: 128 },
      status: { enum: ["ACTIVE", "DISABLED"] },
      validFrom: { bsonType: "date" },
      validUntil: { bsonType: "date" },
      version: { bsonType: "int", minimum: 1 },
      createdAt: { bsonType: "date" },
      createdBy: { bsonType: "string", minLength: 1, maxLength: 256 },
      updatedAt: { bsonType: "date" },
      updatedBy: { bsonType: "string", minLength: 1, maxLength: 256 }
    }
  }
};

const approvalPolicySchema = {
  bsonType: "object",
  required: ["tenantId", "id", "effect", "action", "resourceType", "status", "validFrom", "validUntil"],
  additionalProperties: false,
  properties: {
    tenantId: { bsonType: "string", pattern: "^[A-Za-z0-9][A-Za-z0-9._:-]{1,127}$" },
    id: { bsonType: "string", pattern: "^[A-Za-z0-9][A-Za-z0-9._:-]{1,127}$" },
    effect: { enum: ["ALLOW", "DENY"] },
    action: { bsonType: "string", pattern: "^[a-z][a-z0-9]*(?:[._:-][a-z0-9]+)*$", maxLength: 128 },
    resourceType: { bsonType: "string", pattern: "^[a-z][a-z0-9]*(?:[._:-][a-z0-9]+)*$", maxLength: 128 },
    status: { enum: ["ACTIVE", "DISABLED"] },
    validFrom: { bsonType: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z$" },
    validUntil: { bsonType: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z$" }
  }
};

const approvalValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "approvalId", "policy", "payloadHash", "expectedVersion", "requestedBy", "requestedAt", "expiresAt", "status"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", pattern: "^[0-9a-fA-F-]{36}$" },
      approvalId: { bsonType: "string", pattern: "^[0-9a-fA-F-]{36}$" },
      policy: approvalPolicySchema,
      payloadHash: { bsonType: "string", pattern: "^[a-f0-9]{64}$" },
      expectedVersion: { bsonType: "int", minimum: 0 },
      requestedBy: { bsonType: "string", minLength: 1, maxLength: 256 },
      requestedAt: { bsonType: "date" },
      expiresAt: { bsonType: "date" },
      status: { enum: ["PENDING", "APPROVED", "REJECTED", "EXECUTED"] },
      decision: { enum: ["APPROVED", "REJECTED"] },
      decidedBy: { bsonType: "string", minLength: 1, maxLength: 256 },
      decidedAt: { bsonType: "date" },
      executedAt: { bsonType: "date" }
    }
  }
};

async function ensureCollection(database: Db, name: string, validator: object): Promise<void> {
  const existing = await database.listCollections({ name }, { nameOnly: false }).next();
  if (!existing) {
    await database.createCollection(name, { validator, validationLevel: "strict", validationAction: "error" });
    return;
  }
  if (!existing.options?.validator || !isDeepStrictEqual(existing.options.validator, validator) ||
      existing.options.validationLevel !== "strict" || existing.options.validationAction !== "error") {
    throw new Error("MAC security policy migration requires the exact strict validator for " + name + ".");
  }
}

export const platformAuthorizationPoliciesMigration = defineMigration({
  version: "0053",
  name: "create-platform-authorization-policy-approval-and-policy-storage",
  async up(database: Db) {
    const grants = await database.listCollections({ name: "platform_admin_grants" }, { nameOnly: false }).next();
    const audit = await database.listCollections({ name: "platform_audit_events" }, { nameOnly: false }).next();
    if (!grants?.options?.validator || grants.options.validationLevel !== "strict" || grants.options.validationAction !== "error" ||
        !audit?.options?.validator || audit.options.validationLevel !== "strict" || audit.options.validationAction !== "error") {
      throw new Error("MAC security policy migration requires strict platform grant and audit collections first.");
    }

    await ensureCollection(database, "platform_authorization_policies", policyValidator);
    await ensureCollection(database, "platform_authorization_policy_approvals", approvalValidator);

    await database.collection("platform_authorization_policies").createIndex(
      { tenantId: 1, id: 1 }, { unique: true, name: "uq_platform_authorization_policy_tenant_id" }
    );
    await database.collection("platform_authorization_policies").createIndex(
      { tenantId: 1, status: 1, action: 1, resourceType: 1 }, { name: "ix_platform_authorization_policy_lookup" }
    );
    await database.collection("platform_authorization_policy_approvals").createIndex(
      { approvalId: 1 }, { unique: true, name: "uq_platform_authorization_policy_approval_id" }
    );
    await database.collection("platform_authorization_policy_approvals").createIndex(
      { status: 1, expiresAt: 1, requestedBy: 1 }, { name: "ix_platform_authorization_policy_approval_queue" }
    );
  }
});
