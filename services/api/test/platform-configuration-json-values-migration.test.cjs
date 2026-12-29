const test = require("node:test");
const assert = require("node:assert/strict");
const { platformConfigurationJsonValueMigration, platformConfigurationJsonValueValidator } = require("../dist/database/migrations/0067-platform-configuration-json-values");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

const strictOutbox = {
  options: {
    validator: { $jsonSchema: { bsonType: "object" } },
    validationLevel: "strict",
    validationAction: "error"
  }
};
const previousValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["_id", "scope", "tenantId", "configKey", "revision", "value", "isCurrent", "createdBy", "changeReason", "createdAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "string", minLength: 36, maxLength: 36 },
      scope: { enum: ["platform", "tenant"] },
      tenantId: { bsonType: ["string", "null"], minLength: 2, maxLength: 128 },
      configKey: { bsonType: "string", minLength: 1, maxLength: 160, pattern: "^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$" },
      revision: { bsonType: "int", minimum: 1 },
      value: { bsonType: "object" },
      isCurrent: { bsonType: "bool" },
      createdBy: { bsonType: "string", minLength: 1, maxLength: 128 },
      changeReason: { bsonType: "string", minLength: 1, maxLength: 500 },
      createdAt: { bsonType: "date" }
    }
  }
};

function database(registryValidator = previousValidator, outbox = strictOutbox, invalidScopeRecord = null) {
  const collections = new Map([
    ["outbox_events", outbox],
    ["platform_configurations", {
      options: {
        validator: registryValidator,
        validationLevel: "strict",
        validationAction: "error"
      }
    }]
  ]);
  const command = [];
  const db = {
    listCollections: ({ name }) => ({ next: async () => collections.get(name) ?? null }),
    collection: () => ({ findOne: async () => invalidScopeRecord }),
    command: async input => { command.push(input); return { ok: 1 }; }
  };
  return { db, command };
}

test("migration 0067 is registered after migration 0066", () => {
  const previous = ULMS_MIGRATIONS.findIndex(item => item.version === "0066");
  const current = ULMS_MIGRATIONS.findIndex(item => item.version === "0067");
  assert.ok(previous >= 0);
  assert.equal(current, previous + 1);
  assert.equal(ULMS_MIGRATIONS[current].checksum, platformConfigurationJsonValueMigration.checksum);
});

test("widens the existing strict registry to the exact JSON value policy without rebuilding indexes", async () => {
  const { db, command } = database();
  await platformConfigurationJsonValueMigration.up(db);
  assert.equal(command.length, 1);
  assert.equal(command[0].collMod, "platform_configurations");
  assert.deepEqual(command[0].validator, platformConfigurationJsonValueValidator);
  assert.equal(command[0].validationLevel, "strict");
  assert.equal(command[0].validationAction, "error");
  assert.deepEqual(
    platformConfigurationJsonValueValidator.$jsonSchema.properties.value.bsonType,
    ["object", "array", "string", "int", "long", "double", "decimal", "bool", "null"]
  );
  assert.equal(platformConfigurationJsonValueValidator.$jsonSchema.properties.revision.maximum, 2_147_483_647);
});

test("is idempotent when the exact target validator is already installed", async () => {
  const { db, command } = database(platformConfigurationJsonValueValidator);
  await platformConfigurationJsonValueMigration.up(db);
  assert.equal(command.length, 0);
});

test("fails closed on validator drift and does not issue collMod", async () => {
  const { db, command } = database({ $jsonSchema: { bsonType: "object", properties: { unexpected: { bsonType: "string" } } } });
  await assert.rejects(platformConfigurationJsonValueMigration.up(db), /detected validator drift/i);
  assert.equal(command.length, 0);
});

test("requires both the strict outbox and the existing strict configuration collection", async () => {
  const noOutbox = database(previousValidator, undefined);
  await assert.rejects(platformConfigurationJsonValueMigration.up(noOutbox.db), /strict transactional outbox foundation/i);
  assert.equal(noOutbox.command.length, 0);

  const missingRegistry = {
    listCollections: ({ name }) => ({ next: async () => name === "outbox_events" ? strictOutbox : null }),
    command: async () => assert.fail("must not modify a missing registry")
  };
  await assert.rejects(platformConfigurationJsonValueMigration.up(missingRegistry), /existing strict registry/i);
});


test("refuses to tighten scope validation while inconsistent legacy rows exist", async () => {
  const { db, command } = database(previousValidator, strictOutbox, { _id: "legacy-platform-tenant-mismatch" });
  await assert.rejects(platformConfigurationJsonValueMigration.up(db), /inconsistent platform\/tenant scope/i);
  assert.equal(command.length, 0);
});
