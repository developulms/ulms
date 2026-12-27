const test = require("node:test");
const assert = require("node:assert/strict");
const { platformAuthorizationPoliciesMigration } = require("../dist/database/migrations/0063-platform-authorization-policies");
const { ULMS_MIGRATIONS } = require("../dist/database/migrations/registry");

test("migration 0063 creates strict policy and independent approval collections", async () => {
  const strict = { validator: { $jsonSchema: { bsonType: "object" } }, validationLevel: "strict", validationAction: "error" };
  const collections = new Map([
    ["platform_admin_grants", { options: strict }],
    ["platform_audit_events", { options: strict }]
  ]);
  const created = [];
  const indexes = [];
  const db = {
    listCollections: ({ name }) => ({ next: async () => collections.get(name) ?? null }),
    createCollection: async (name, options) => {
      created.push({ name, options });
      collections.set(name, { options });
    },
    collection: name => ({
      createIndex: async (keys, options) => indexes.push({ collection: name, keys, options })
    })
  };
  await platformAuthorizationPoliciesMigration.up(db);
  assert.deepEqual(created.map(item => item.name).sort(), [
    "platform_authorization_policies",
    "platform_authorization_policy_approvals"
  ]);
  for (const item of created) {
    assert.equal(item.options.validationLevel, "strict");
    assert.equal(item.options.validationAction, "error");
    assert.equal(item.options.validator.$jsonSchema.additionalProperties, false);
  }
  const policy = created.find(item => item.name === "platform_authorization_policies");
  assert.ok(policy.options.validator.$jsonSchema.required.includes("tenantId"));
  assert.ok(policy.options.validator.$jsonSchema.required.includes("version"));
  const approval = created.find(item => item.name === "platform_authorization_policy_approvals");
  assert.ok(approval.options.validator.$jsonSchema.required.includes("payloadHash"));
  assert.ok(approval.options.validator.$jsonSchema.required.includes("expectedVersion"));
  assert.equal(approval.options.validator.$jsonSchema.properties.policy.additionalProperties, false);
  assert.equal(indexes.length, 4);
  assert.ok(indexes.some(item => item.options.name === "uq_platform_authorization_policy_tenant_id"));
  assert.ok(indexes.some(item => item.options.name === "uq_platform_authorization_policy_approval_id"));
});

test("migration requires strict grant and audit prerequisites before creating policy collections", async () => {
  let creates = 0;
  const db = {
    listCollections: () => ({ next: async () => null }),
    createCollection: async () => { creates += 1; }
  };
  await assert.rejects(platformAuthorizationPoliciesMigration.up(db), /strict platform grant and audit collections first/i);
  assert.equal(creates, 0);
});

test("migration fails closed when an existing policy collection has validator drift", async () => {
  const strict = { validator: { $jsonSchema: { bsonType: "object" } }, validationLevel: "strict", validationAction: "error" };
  const db = {
    listCollections: ({ name }) => ({ next: async () => {
      if (name === "platform_admin_grants" || name === "platform_audit_events") return { options: strict };
      if (name === "platform_authorization_policies") return { options: { ...strict, validator: { drifted: true } } };
      return null;
    } }),
    createCollection: async () => assert.fail("existing policy collection must not be recreated"),
    collection: () => ({ createIndex: async () => assert.fail("indexes must not be changed after validator drift") })
  };
  await assert.rejects(platformAuthorizationPoliciesMigration.up(db), /exact strict validator/i);
});

test("migration 0063 follows the already-registered hosting provider migration 0062",()=>{const previous=ULMS_MIGRATIONS.findIndex(item=>item.version==="0062");const current=ULMS_MIGRATIONS.findIndex(item=>item.version==="0063");assert.equal(platformAuthorizationPoliciesMigration.version,"0063");assert.equal(current,previous+1);assert.equal(ULMS_MIGRATIONS[current].checksum,platformAuthorizationPoliciesMigration.checksum);});
