const test = require("node:test");
const assert = require("node:assert/strict");
const { academicCalendarPoliciesMigration } = require("../dist/database/migrations/0010-academic-calendar-policies");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");
const { academicCalendarPolicyGuardsMigration } = require("../dist/database/migrations/0011-academic-calendar-policy-guards");
const { academicCalendarPolicyPinningMigration } = require("../dist/database/migrations/0012-academic-calendar-policy-pinning");
const { academicCalendarPolicyAuditMigration } = require("../dist/database/migrations/0013-academic-calendar-policy-audit");
const { academicCalendarPolicyRetirementAuditMigration } = require("../dist/database/migrations/0014-academic-calendar-policy-retirement-audit");
const { academicCalendarTermCancellationMigration } = require("../dist/database/migrations/0015-academic-calendar-term-cancellation");
const { academicCalendarRevisionRestoreMigration } = require("../dist/database/migrations/0016-academic-calendar-revision-restore");
const { academicCalendarTermPolicyWindowsMigration } = require("../dist/database/migrations/0017-academic-calendar-term-policy-windows");

function fakeDatabase(exists = false) {
  const calls = { created: [], commands: [], indexes: [] };
  return {
    calls,
    listCollections: () => ({ hasNext: async () => exists }),
    createCollection: async (name, options) => { calls.created.push({ name, options }); },
    command: async (command) => { calls.commands.push(command); },
    collection: () => ({ createIndex: async (keys, options) => { calls.indexes.push({ keys, options }); } })
  };
}

test("institutional calendar policy migrations are registered in forward order", () => {
  assert.equal(academicCalendarPoliciesMigration.version, "0010");
  assert.equal(academicCalendarPolicyGuardsMigration.version, "0011");
  assert.equal(academicCalendarPolicyPinningMigration.version, "0012");
  assert.equal(academicCalendarPolicyAuditMigration.version, "0013");
  assert.equal(academicCalendarPolicyRetirementAuditMigration.version, "0014");
  assert.equal(academicCalendarTermCancellationMigration.version, "0015");
  assert.equal(ULMS_MIGRATIONS.find((migration) => migration.version === "0017").version, "0017");
  assert.equal(ULMS_MIGRATIONS.find((migration) => migration.version === "0017").checksum, academicCalendarTermPolicyWindowsMigration.checksum);
});

test("migration creates a strict tenant-scoped effective-dated policy collection", async () => {
  const database = fakeDatabase();
  await academicCalendarPoliciesMigration.up(database);
  const created = database.calls.created[0];
  assert.equal(created.name, "academic_calendar_policies");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  const schema = created.options.validator.$jsonSchema;
  assert.ok(schema.required.includes("tenantId"));
  assert.ok(schema.required.includes("effectiveFrom"));
  assert.ok(schema.required.includes("effectiveTo"));
  assert.deepEqual(schema.properties.status.enum, ["draft", "published", "retired"]);
  assert.deepEqual(database.calls.indexes.map((entry) => entry.options.name), [
    "uq_academic_calendar_policy_tenant_code_version",
    "ix_academic_calendar_policy_effectivity"
  ]);
  assert.equal(database.calls.indexes[0].options.unique, true);
});

test("migration upgrades the existing collection validator without recreating it", async () => {
  const database = fakeDatabase(true);
  await academicCalendarPoliciesMigration.up(database);
  assert.equal(database.calls.created.length, 0);
  assert.equal(database.calls.commands[0].collMod, "academic_calendar_policies");
});

test("publication guard migration creates a strict tenant/code serialization collection", async () => {
  const database = fakeDatabase();
  await academicCalendarPolicyGuardsMigration.up(database);
  const created = database.calls.created[0];
  assert.equal(created.name, "academic_calendar_policy_guards");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  const schema = created.options.validator.$jsonSchema;
  assert.ok(schema.required.includes("tenantId"));
  assert.ok(schema.required.includes("policyCode"));
  assert.ok(schema.required.includes("revision"));
  assert.equal(schema.additionalProperties, false);
  assert.equal(database.calls.indexes[0].options.unique, true);
  assert.equal(database.calls.indexes[0].options.name, "uq_academic_calendar_policy_guard_tenant_code");
});

test("publication guard migration upgrades an existing collection validator", async () => {
  const database = fakeDatabase(true);
  await academicCalendarPolicyGuardsMigration.up(database);
  assert.equal(database.calls.created.length, 0);
  assert.equal(database.calls.commands[0].collMod, "academic_calendar_policy_guards");
});


test("calendar policy pin migration adds strict policyRef shape and tenant lookup index", async () => {
  const database = fakeDatabase(true);
  await academicCalendarPolicyPinningMigration.up(database);
  assert.equal(database.calls.commands[0].collMod, "academic_calendars");
  assert.equal(database.calls.commands[1].collMod, "academic_calendar_revisions");
  const schema = database.calls.commands[0].validator.$jsonSchema;
  assert.ok(schema.required.includes("tenantId"));
  assert.deepEqual(schema.properties.policyRef.required, ["policyId", "policyCode", "version"]);
  assert.equal(schema.properties.policyRef.additionalProperties, false);
  const revisionSnapshot = database.calls.commands[1].validator.$jsonSchema.properties.snapshot;
  assert.deepEqual(revisionSnapshot.properties.policyRef.required, ["policyId", "policyCode", "version"]);
  assert.equal(database.calls.indexes[0].options.name, "ix_academic_calendar_pinned_policy");
});


test("policy audit migration creates strict append-only tenant audit records and history indexes", async () => {
  const database = fakeDatabase();
  await academicCalendarPolicyAuditMigration.up(database);
  const created = database.calls.created[0];
  assert.equal(created.name, "academic_calendar_policy_audit");
  assert.equal(created.options.validationLevel, "strict");
  assert.equal(created.options.validationAction, "error");
  const schema = created.options.validator.$jsonSchema;
  assert.ok(schema.required.includes("tenantId"));
  assert.ok(schema.required.includes("policyId"));
  assert.ok(schema.required.includes("actorId"));
  assert.deepEqual(schema.properties.action.enum, ["draft-created", "draft-updated", "published"]);
  assert.equal(schema.additionalProperties, false);
  assert.deepEqual(database.calls.indexes.map((entry) => entry.options.name), [
    "ix_academic_calendar_policy_audit_history",
    "ix_academic_calendar_policy_audit_version_action"
  ]);
});

test("policy audit migration upgrades an existing audit collection validator", async () => {
  const database = fakeDatabase(true);
  await academicCalendarPolicyAuditMigration.up(database);
  assert.equal(database.calls.created.length, 0);
  assert.equal(database.calls.commands[0].collMod, "academic_calendar_policy_audit");
});


test("policy retirement migration upgrades the strict audit validator for reasoned retirement evidence", async () => {
  const database = fakeDatabase(true);
  await academicCalendarPolicyRetirementAuditMigration.up(database);
  const command = database.calls.commands[0];
  assert.equal(command.collMod, "academic_calendar_policy_audit");
  assert.equal(command.validationLevel, "strict");
  assert.equal(command.validationAction, "error");
  const schema = command.validator.$jsonSchema;
  assert.deepEqual(schema.properties.action.enum, ["draft-created", "draft-updated", "published", "retired"]);
  assert.deepEqual(schema.properties.reason, { bsonType: "string", minLength: 10, maxLength: 500 });
  assert.equal(schema.additionalProperties, false);
  assert.deepEqual(schema.oneOf[1].required, ["reason"]);
});


test("term cancellation migration expands calendar/revision validators and creates dependency registry", async () => {
  const database = fakeDatabase(false);
  await academicCalendarTermCancellationMigration.up(database);
  assert.equal(database.calls.commands[0].collMod, "academic_calendars");
  assert.deepEqual(
    database.calls.commands[0].validator.$jsonSchema.properties.terms.items.properties.status.enum,
    ["scheduled", "active", "completed", "cancelled"]
  );
  assert.equal(database.calls.commands[1].collMod, "academic_calendar_revisions");
  const revisionSchema = database.calls.commands[1].validator.$jsonSchema;
  assert.ok(revisionSchema.properties.action.enum.includes("term-cancelled"));
  assert.deepEqual(revisionSchema.oneOf[1].required, ["reason"]);
  const dependency = database.calls.created.find((entry) => entry.name === "academic_term_dependencies");
  assert.equal(dependency.options.validationLevel, "strict");
  assert.ok(dependency.options.validator.$jsonSchema.required.includes("tenantId"));
  const guard = database.calls.created.find((entry) => entry.name === "academic_term_dependency_guards");
  assert.equal(guard.options.validationLevel, "strict");
  assert.ok(guard.options.validator.$jsonSchema.required.includes("calendarId"));
  assert.deepEqual(database.calls.indexes.map((entry) => entry.options.name), [
    "uq_academic_term_dependency_guard",
    "uq_academic_term_dependency_identity",
    "ix_academic_term_dependency_guard"
  ]);
});

test("term cancellation migration upgrades an existing dependency registry", async () => {
  const database = fakeDatabase(true);
  await academicCalendarTermCancellationMigration.up(database);
  assert.equal(database.calls.commands[2].collMod, "academic_term_dependencies");
  assert.equal(database.calls.commands[3].collMod, "academic_term_dependency_guards");
});


test("revision restore migration adds a reasoned append-only restore action", async () => {
  const database = fakeDatabase(true);
  await academicCalendarRevisionRestoreMigration.up(database);
  const command = database.calls.commands[0];
  assert.equal(command.collMod, "academic_calendar_revisions");
  assert.equal(command.validationLevel, "strict");
  assert.equal(command.validationAction, "error");
  const schema = command.validator.$jsonSchema;
  assert.ok(schema.properties.action.enum.includes("revision-restored"));
  assert.deepEqual(schema.oneOf[2].required, ["reason"]);
  assert.deepEqual(schema.oneOf[2].properties.reason, {
    bsonType: "string", minLength: 10, maxLength: 500
  });
});


test("term policy windows migration adds date fields to calendar and immutable revision snapshots", async () => {
  const database = fakeDatabase(true);
  await academicCalendarTermPolicyWindowsMigration.up(database);
  assert.equal(database.calls.commands.length, 2);
  assert.equal(database.calls.commands[0].collMod, "academic_calendars");
  assert.equal(database.calls.commands[1].collMod, "academic_calendar_revisions");
  const calendarTerm = database.calls.commands[0].validator.$jsonSchema.properties.terms.items;
  const revisionTerm = database.calls.commands[1].validator.$jsonSchema.properties.snapshot.properties.terms.items;
  for (const field of ["registrationStartDate", "registrationEndDate", "examinationStartDate", "examinationEndDate"]) {
    assert.deepEqual(calendarTerm.properties[field], { bsonType: "date" });
    assert.deepEqual(revisionTerm.properties[field], { bsonType: "date" });
  }
  assert.equal(database.calls.commands[0].validationLevel, "strict");
  assert.equal(database.calls.commands[1].validationAction, "error");
});
