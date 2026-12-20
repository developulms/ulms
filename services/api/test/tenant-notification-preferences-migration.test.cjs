const test = require("node:test");
const assert = require("node:assert/strict");
const { tenantNotificationPreferencesMigration } = require("../dist/database/migrations/0052-tenant-notification-preferences");

function fixture(existing = null) {
  const collections = new Map();
  if (existing) collections.set("tenant_notification_preferences", existing);
  const indexCalls = [];
  const db = {
    listCollections({ name }) {
      return { next: async () => collections.get(name) ?? null };
    },
    async createCollection(name, options) {
      collections.set(name, { options });
    },
    collection() {
      return {
        async createIndex(...args) {
          indexCalls.push(args);
          return "created";
        }
      };
    }
  };
  return { db, collections, indexCalls };
}

test("notification preferences migration creates a strict tenant-scoped collection and unique actor index", async () => {
  const f = fixture();
  await tenantNotificationPreferencesMigration.up(f.db);
  const stored = f.collections.get("tenant_notification_preferences");
  assert.equal(stored.options.validationLevel, "strict");
  assert.equal(stored.options.validationAction, "error");
  const schema = stored.options.validator.$jsonSchema;
  for (const field of ["_id", "tenantId", "actorId", "mutedCategories", "updatedAt"]) {
    assert.ok(schema.required.includes(field));
  }
  assert.equal(schema.additionalProperties, false);
  assert.deepEqual(f.indexCalls, [[
    { tenantId: 1, actorId: 1 },
    { name: "uq_tenant_notification_preferences_actor", unique: true }
  ]]);
});

test("notification preferences migration rejects an incompatible existing collection", async () => {
  const f = fixture({ options: {
    validator: { $jsonSchema: { bsonType: "string" } },
    validationLevel: "strict",
    validationAction: "error"
  } });
  await assert.rejects(tenantNotificationPreferencesMigration.up(f.db), /exact strict schema validator/);
  assert.equal(f.indexCalls.length, 0);
});
