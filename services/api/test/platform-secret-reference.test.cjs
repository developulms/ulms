const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeManagedSecretReference, PlatformSecretReferenceService } = require("../dist/platform-admin/platform-secret-reference.service");

const valid = {
  secretRef: "vault://ulms/platform/mongodb",
  provider: "vault",
  purpose: "MongoDB application connection",
  rotationIntervalDays: 30
};

test("managed secret references accept metadata and reject raw credential material", () => {
  assert.deepEqual(normalizeManagedSecretReference(valid), valid);
  for (const value of [
    null, [], { ...valid, extra: true }, { ...valid, secretRef: "mongodb+srv://user:password@cluster" },
    { ...valid, secretRef: "vault://ulms/path", provider: "secret-manager" },
    { ...valid, rotationIntervalDays: 0 }, { ...valid, rotationIntervalDays: 366 },
    { ...valid, purpose: "  " }, { ...valid, secretRef: "secret://path", provider: "vault" }
  ]) assert.throws(() => normalizeManagedSecretReference(value));
});

test("publishing managed secret metadata delegates privilege, versioning and audit to registry", async () => {
  const calls = [];
  const registry = {
    publish: async input => {
      calls.push(input);
      return { scope: input.scope, tenantId: input.tenantId, version: 3, createdAt: "2026-12-20T00:00:00.000Z" };
    }
  };
  const service = new PlatformSecretReferenceService(registry);
  const result = await service.publish({
    principal: { subjectId: "admin-1" }, scope: "platform", tenantId: null,
    credentialKey: "mongodb.primary", value: valid, reason: "Approved credential rotation"
  });
  assert.equal(result.version, 3);
  assert.equal(calls[0].key, "secrets.mongodb.primary");
  assert.equal(calls[0].value.secretRef, valid.secretRef);
  assert.equal(result.secretRef, undefined);
});

test("reading a managed credential returns metadata but never its secret reference", async () => {
  const registry = {
    readCurrent: async () => ({
      scope: "platform", tenantId: null, key: "secrets.mongodb.primary",
      version: 3, value: valid, createdAt: "2026-12-20T00:00:00.000Z"
    })
  };
  const service = new PlatformSecretReferenceService(registry);
  const result = await service.read({
    principal: { subjectId: "admin-1" }, scope: "platform", tenantId: null,
    credentialKey: "mongodb.primary"
  });
  assert.equal(result.provider, "vault");
  assert.equal(result.version, 3);
  assert.equal(result.secretRef, undefined);
  assert.equal(JSON.stringify(result).includes("vault://"), false);
});
