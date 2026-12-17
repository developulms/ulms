const test = require("node:test");
const assert = require("node:assert/strict");
const { admissionsIntakeTimelineIndexMigration } = require("../dist/database/migrations/0046-admissions-intake-timeline-index");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

test("admissions intake timeline index migration follows the current migration sequence", () => {
  const previous = ULMS_MIGRATIONS.findIndex(item => item.version === "0045");
  const current = ULMS_MIGRATIONS.findIndex(item => item.version === "0046");
  assert.ok(previous >= 0);
  assert.equal(current, previous + 1);
  assert.equal(ULMS_MIGRATIONS[current].checksum, admissionsIntakeTimelineIndexMigration.checksum);
});

test("admissions intake timeline migration creates a tenant-leading sort index", async () => {
  const indexes = [];
  const database = {
    collection: name => ({ createIndex: async (keys, options) => indexes.push({ collection: name, keys, options }) })
  };
  await admissionsIntakeTimelineIndexMigration.up(database);
  assert.deepEqual(indexes, [{
    collection: "admissions_intakes",
    keys: { tenantId: 1, opensAt: -1, _id: 1 },
    options: { name: "ix_admissions_intake_timeline" }
  }]);
});
