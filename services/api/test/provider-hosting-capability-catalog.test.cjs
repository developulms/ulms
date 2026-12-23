const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createHostingProviderManifest,
  evaluateHostingProvisioningPlan
} = require("../dist/integrations/hosting-orchestration-policy");

const base = {
  version: "1.0.0",
  status: "active",
  regions: ["global"],
  credentialRef: "vault://ulms/providers/test/account",
  publishedAt: "2026-12-23T00:00:00Z"
};

const plan = {
  planId: "static-web-preview",
  revision: 1,
  tenantId: "tenant-ulms",
  environment: "preview",
  resourceType: "static-site",
  region: "global",
  capability: "static-web",
  artifactSha256: "b".repeat(64),
  configRevision: 1,
  status: "approved",
  createdBy: "actor-author",
  approvedBy: "actor-approver",
  executedBy: "actor-operator",
  approvedAt: "2026-12-23T00:00:00Z",
  estimatedMonthlyCostUsd: 0,
  monthlyBudgetUsd: 100,
  dataClassification: "public",
  backupEnabled: false,
  recoveryPointHours: 0,
  networkIsolation: false,
  demoDataEnabled: false,
  idempotencyKey: "ulms_static_preview_0001"
};
const context = { tenantId: "tenant-ulms", asOf: "2026-12-23T00:01:00Z" };

test("catalogues requested multi-provider families without certifying live connectivity", () => {
  for (const providerId of [
    "namecheap", "bluehost", "render", "railway", "aws", "azure", "digitalocean",
    "vercel", "cloudflare", "netlify", "github-pages", "gcp"
  ]) {
    const manifest = createHostingProviderManifest({
      ...base,
      providerId,
      resourceTypes: ["static-site"],
      capabilities: ["static-web", "spa-fallback"]
    });
    assert.equal(manifest.providerId, providerId);
    assert.equal(Object.isFrozen(manifest), true);
  }
});

test("permits an explicitly static-only shared-hosting target", () => {
  const manifest = createHostingProviderManifest({
    ...base,
    providerId: "namecheap",
    resourceTypes: ["static-site"],
    capabilities: ["static-web", "spa-fallback"]
  });
  const result = evaluateHostingProvisioningPlan(manifest, plan, context);
  assert.equal(result.allowed, true);
  assert.equal(result.providerId, "namecheap");
  assert.equal(result.resourceType, "static-site");
});

test("does not infer API or worker support from a shared-hosting provider entry", () => {
  const manifest = createHostingProviderManifest({
    ...base,
    providerId: "bluehost",
    resourceTypes: ["static-site"],
    capabilities: ["static-web", "spa-fallback"]
  });
  assert.equal(
    evaluateHostingProvisioningPlan(manifest, { ...plan, resourceType: "api-service" }, context).reason,
    "RESOURCE_UNSUPPORTED"
  );
  assert.equal(
    evaluateHostingProvisioningPlan(manifest, { ...plan, capability: "node-runtime" }, context).reason,
    "CAPABILITY_UNSUPPORTED"
  );
});

test("accepts a separately declared application-runtime capability profile", () => {
  const manifest = createHostingProviderManifest({
    ...base,
    providerId: "railway",
    resourceTypes: ["api-service", "worker"],
    capabilities: ["provision", "node-runtime", "long-running-process", "logs", "secret-manager"]
  });
  const apiPlan = {
    ...plan,
    planId: "api-preview",
    resourceType: "api-service",
    capability: "node-runtime"
  };
  const result = evaluateHostingProvisioningPlan(manifest, apiPlan, context);
  assert.equal(result.allowed, true);
  assert.equal(result.resourceType, "api-service");
});

test("rejects unverified capabilities outside the provider's declared profile", () => {
  assert.throws(() => createHostingProviderManifest({
    ...base,
    providerId: "render",
    resourceTypes: ["api-service"],
    capabilities: ["magic-deploy"]
  }), TypeError);
});


test("requires an independent, recent approval and recovery controls for production", () => {
  const manifest = createHostingProviderManifest({
    ...base,
    providerId: "aws",
    resourceTypes: ["api-service"],
    capabilities: ["provision", "oci-runtime", "private-network", "backup", "restore"]
  });
  const productionPlan = {
    ...plan,
    planId: "api-production",
    environment: "production",
    resourceType: "api-service",
    capability: "oci-runtime",
    createdBy: "actor-author",
    approvedBy: "actor-security-approver",
    executedBy: "actor-deployer",
    backupEnabled: true,
    recoveryPointHours: 1,
    networkIsolation: true,
    dataClassification: "confidential"
  };
  assert.equal(
    evaluateHostingProvisioningPlan(manifest, productionPlan, context).allowed,
    true
  );
  assert.equal(
    evaluateHostingProvisioningPlan(
      manifest,
      { ...productionPlan, approvedBy: "actor-author" },
      context
    ).reason,
    "APPROVAL_NOT_INDEPENDENT"
  );
  assert.equal(
    evaluateHostingProvisioningPlan(
      manifest,
      { ...productionPlan, backupEnabled: false },
      context
    ).reason,
    "BACKUP_POLICY_REQUIRED"
  );
  assert.equal(
    evaluateHostingProvisioningPlan(
      manifest,
      { ...productionPlan, demoDataEnabled: true },
      context
    ).reason,
    "PRODUCTION_DEMO_DATA_FORBIDDEN"
  );
});

test("rejects raw credentials, traversal references, malformed versions and timestamps", () => {
  const valid = {
    ...base,
    providerId: "render",
    resourceTypes: ["api-service"],
    capabilities: ["node-runtime"]
  };
  assert.throws(() => createHostingProviderManifest({
    ...valid,
    credentialRef: "super-secret-token-value"
  }), TypeError);
  assert.throws(() => createHostingProviderManifest({
    ...valid,
    credentialRef: "vault://ulms/../root"
  }), TypeError);
  assert.throws(() => createHostingProviderManifest({
    ...valid,
    version: "v1"
  }), TypeError);
  assert.throws(() => createHostingProviderManifest({
    ...valid,
    publishedAt: "not-a-date"
  }), TypeError);
});
