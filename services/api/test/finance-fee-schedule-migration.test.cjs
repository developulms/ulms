const test = require("node:test");
const assert = require("node:assert/strict");
const { financeFeeSchedulesMigration } = require("../dist/database/migrations/0064-finance-fee-schedules");

function fakeDatabase(existing = new Map()) {
  const calls = { created: [], indexes: [] };
  return {
    calls,
    existing,
    listCollections: ({ name }) => ({
      next: async () => existing.has(name) ? { name, options: existing.get(name) } : null
    }),
    createCollection: async (name, options) => {
      calls.created.push({ name, options });
      existing.set(name, options);
    },
    collection: name => ({
      createIndex: async (keys, options) => { calls.indexes.push({ collection: name, keys, options }); }
    })
  };
}

test("fee schedule migration applies strict ISO 4217 enums to every currency-bearing collection", async () => {
  const database = fakeDatabase();
  await financeFeeSchedulesMigration.up(database);
  assert.deepEqual(database.calls.created.map(entry => entry.name), [
    "finance_fee_schedules",
    "finance_fee_schedule_versions",
    "finance_fee_schedule_scope_guards",
    "finance_fee_schedule_audit"
  ]);
  for (const { options } of database.calls.created) {
    assert.equal(options.validationLevel, "strict");
    assert.equal(options.validationAction, "error");
  }

  for (const name of ["finance_fee_schedules", "finance_fee_schedule_versions", "finance_fee_schedule_scope_guards"]) {
    const currency = database.existing.get(name).validator.$jsonSchema.properties.currency;
    assert.equal(currency.bsonType, "string");
    assert.ok(currency.enum.includes("EUR"));
    assert.ok(currency.enum.includes("USD"));
    assert.equal(currency.enum.includes("ZZZ"), false);
  }
  assert.equal(database.calls.indexes.length, 6);
});

test("fee schedule migration is idempotent for exact schemas and rejects validator drift", async () => {
  const first = fakeDatabase();
  await financeFeeSchedulesMigration.up(first);
  const existing = new Map(first.existing);
  const second = fakeDatabase(existing);
  await financeFeeSchedulesMigration.up(second);
  assert.equal(second.calls.created.length, 0);

  const drifted = new Map(existing);
  drifted.set("finance_fee_schedules", {
    ...drifted.get("finance_fee_schedules"),
    validationAction: "warn"
  });
  const third = fakeDatabase(drifted);
  await assert.rejects(() => financeFeeSchedulesMigration.up(third), /exact strict fee schedule schema/);
  assert.equal(third.calls.created.length, 0);
});
