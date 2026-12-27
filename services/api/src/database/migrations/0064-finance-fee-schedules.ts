import { isDeepStrictEqual } from "node:util";
import { Db } from "mongodb";
import { defineMigration } from "./define-migration";

const ISO_4217_CURRENCIES = [...new Set(Intl.supportedValuesOf("currency"))].sort();
const scopeSchema = {
  bsonType: "object",
  additionalProperties: false,
  properties: {
    programId: { bsonType: "string", minLength: 1, maxLength: 128 },
    academicTermId: { bsonType: "string", minLength: 3, maxLength: 128 }
  }
};
const scheduleValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "name", "description", "currency", "scope", "scopeKey",
      "effectiveFrom", "effectiveTo", "currentVersion", "status", "createdBy", "updatedBy",
      "createdAt", "updatedAt", "publishedAt", "retiredAt", "retiredBy"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      name: { bsonType: "string", minLength: 2, maxLength: 160 },
      description: { bsonType: "string", maxLength: 2000 },
      currency: { bsonType: "string", enum: ISO_4217_CURRENCIES },
      scope: scopeSchema,
      scopeKey: { bsonType: "string", minLength: 3, maxLength: 260 },
      effectiveFrom: { bsonType: "date" },
      effectiveTo: { bsonType: "date" },
      currentVersion: { bsonType: "int", minimum: 1 },
      status: { enum: ["draft", "published", "retired"] },
      createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      updatedBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
      publishedAt: { bsonType: ["date", "null"] },
      retiredAt: { bsonType: ["date", "null"] },
      retiredBy: { bsonType: ["string", "null"], maxLength: 128 }
    }
  }
};
const lineSchema = {
  bsonType: "object",
  required: ["code", "label", "amountMinor", "frequency", "mandatory"],
  additionalProperties: false,
  properties: {
    code: { bsonType: "string", minLength: 2, maxLength: 24, pattern: "^[A-Z][A-Z0-9_-]+$" },
    label: { bsonType: "string", minLength: 2, maxLength: 120 },
    amountMinor: { bsonType: ["int", "long", "double"], minimum: 0, maximum: 1000000000000 },
    frequency: { enum: ["one-time", "per-term", "annual"] },
    mandatory: { bsonType: "bool" }
  }
};
const versionValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "scheduleId", "version", "name", "description", "currency",
      "scope", "scopeKey", "effectiveFrom", "effectiveTo", "lines", "changeNote", "createdBy", "createdAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      scheduleId: { bsonType: "string", minLength: 36, maxLength: 36 },
      version: { bsonType: "int", minimum: 1 },
      name: { bsonType: "string", minLength: 2, maxLength: 160 },
      description: { bsonType: "string", maxLength: 2000 },
      currency: { bsonType: "string", enum: ISO_4217_CURRENCIES },
      scope: scopeSchema,
      scopeKey: { bsonType: "string", minLength: 3, maxLength: 260 },
      effectiveFrom: { bsonType: "date" },
      effectiveTo: { bsonType: "date" },
      lines: { bsonType: "array", minItems: 1, maxItems: 50, items: lineSchema },
      changeNote: { bsonType: "string", minLength: 2, maxLength: 300 },
      createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      createdAt: { bsonType: "date" }
    }
  }
};
const auditValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "scheduleId", "action", "version", "actor", "occurredAt", "fromStatus", "toStatus"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      scheduleId: { bsonType: "string", minLength: 36, maxLength: 36 },
      action: { enum: ["created", "version-created", "published", "retired"] },
      version: { bsonType: "int", minimum: 1 },
      actor: { bsonType: "string", minLength: 1, maxLength: 128 },
      occurredAt: { bsonType: "date" },
      fromStatus: { bsonType: ["string", "null"], enum: ["draft", "published", "retired", null] },
      toStatus: { enum: ["draft", "published", "retired"] },
      reason: { bsonType: "string", minLength: 2, maxLength: 300 }
    }
  }
};
const scopeGuardValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "tenantId", "scopeKey", "currency", "revision", "updatedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 3, maxLength: 400 },
      tenantId: { bsonType: "string", minLength: 2, maxLength: 128 },
      scopeKey: { bsonType: "string", minLength: 3, maxLength: 260 },
      currency: { bsonType: "string", enum: ISO_4217_CURRENCIES },
      revision: { bsonType: "int", minimum: 0 },
      updatedAt: { bsonType: "date" }
    }
  }
};
async function ensureStrictCollection(database: Db, name: string, validator: object): Promise<void> {
  const existing = await database.listCollections({ name }, { nameOnly: false }).next();
  if (!existing) {
    await database.createCollection(name, { validator, validationLevel: "strict", validationAction: "error" });
    return;
  }
  if (!existing.options?.validator || !isDeepStrictEqual(existing.options.validator, validator) ||
      existing.options.validationLevel !== "strict" || existing.options.validationAction !== "error") {
    throw new Error(`${name} must use the exact strict fee schedule schema; existing collection was not modified.`);
  }
}
export const financeFeeSchedulesMigration = defineMigration({
  version: "0064",
  name: "create-versioned-tenant-fee-schedules",
  async up(database: Db) {
    await ensureStrictCollection(database, "finance_fee_schedules", scheduleValidator);
    await ensureStrictCollection(database, "finance_fee_schedule_versions", versionValidator);
    await ensureStrictCollection(database, "finance_fee_schedule_scope_guards", scopeGuardValidator);
    await ensureStrictCollection(database, "finance_fee_schedule_audit", auditValidator);
    await database.collection("finance_fee_schedules").createIndex(
      { tenantId: 1, status: 1, updatedAt: -1, _id: 1 },
      { name: "ix_finance_fee_schedule_tenant_status_updated" }
    );
    await database.collection("finance_fee_schedules").createIndex(
      { tenantId: 1, scopeKey: 1, currency: 1, status: 1, effectiveFrom: 1, effectiveTo: 1 },
      { name: "ix_finance_fee_schedule_scope_currency_effective" }
    );
    await database.collection("finance_fee_schedules").createIndex(
      { tenantId: 1, currency: 1, status: 1, effectiveFrom: 1, effectiveTo: 1 },
      { name: "ix_finance_fee_schedule_currency_overlap" }
    );
    await database.collection("finance_fee_schedule_versions").createIndex(
      { tenantId: 1, scheduleId: 1, version: 1 },
      { name: "uq_finance_fee_schedule_version", unique: true }
    );
    await database.collection("finance_fee_schedule_audit").createIndex(
      { tenantId: 1, scheduleId: 1, occurredAt: -1, _id: 1 },
      { name: "ix_finance_fee_schedule_audit_timeline" }
    );
    await database.collection("finance_fee_schedule_scope_guards").createIndex(
      { tenantId: 1, scopeKey: 1, currency: 1 },
      { name: "uq_finance_fee_schedule_scope_guard", unique: true }
    );
  }
});
