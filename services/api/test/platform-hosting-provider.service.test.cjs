const test = require("node:test");
const assert = require("node:assert/strict");
const { createHostingProviderManifest } = require("../dist/integrations/hosting-orchestration-policy");

const valid = {
  providerId: "aws",
  version: "1.0.0",
  status: "active",
  regions: ["eu-west-1"],
  resourceTypes: ["api-service", "worker", "mongodb-cluster"],
  capabilities: ["provision", "backup", "restore"],
  credentialRef: "vault://ulms/providers/aws/prod",
  publishedAt: "2026-12-01T00:00:00Z"
};

test("hosting provider registry accepts validated secret-reference-only metadata", () => {
  const manifest = createHostingProviderManifest(valid);
  assert.equal(manifest.providerId, "aws");
  assert.equal(manifest.credentialRef, valid.credentialRef);
  assert.equal(Object.isFrozen(manifest), true);
  assert.equal(Object.isFrozen(manifest.regions), true);
});

test("hosting provider registry rejects raw credentials and unknown provider fields", () => {
  assert.throws(() => createHostingProviderManifest({ ...valid, credentialRef: "super-secret-token" }));
  assert.throws(() => createHostingProviderManifest({ ...valid, accessToken: "secret" }));
});

test("hosting provider registry rejects malformed capabilities and timestamps", () => {
  assert.throws(() => createHostingProviderManifest({ ...valid, capabilities: ["provision", "root-shell"] }));
  assert.throws(() => createHostingProviderManifest({ ...valid, publishedAt: "yesterday" }));
});
