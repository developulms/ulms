const test = require("node:test");
const assert = require("node:assert/strict");
const { createExtensionManifest, evaluateExtensionActivation } = require("../dist/developer/extension-registry-policy");

const valid = {
  extensionId: "attendance-insights",
  version: "1.2.0",
  publisherId: "publisher-01",
  scope: { kind: "tenant", tenantId: "tenant-01" },
  channel: "stable",
  status: "approved",
  apiMajorVersions: [1, 2],
  runtimes: ["browser", "node"],
  requestedCapabilities: ["course.read", "report.read"],
  artifactSha256: "a".repeat(64),
  signatureAttestationRef: "attestation://registry/extensions/attendance-insights/1.2.0",
  sbomRef: "sbom://registry/extensions/attendance-insights/1.2.0",
  publishedAt: "2026-12-01T00:00:00Z",
  approvedAt: "2026-12-22T11:50:00Z",
  resourceLimits: { memoryMb: 128, cpuMillis: 500, timeoutMs: 5000 }
};
const request = {
  tenantId: "tenant-01",
  apiMajorVersion: 2,
  runtime: "browser",
  asOf: "2026-12-22T12:00:00Z",
  approverSubject: "security-reviewer",
  operatorSubject: "release-operator"
};

test("creates deeply immutable extension manifests", () => {
  const manifest = createExtensionManifest(valid);
  assert.equal(manifest.schemaVersion, 1);
  assert.equal(Object.isFrozen(manifest), true);
  assert.equal(Object.isFrozen(manifest.scope), true);
  assert.equal(Object.isFrozen(manifest.requestedCapabilities), true);
  assert.equal(Object.isFrozen(manifest.resourceLimits), true);
});

test("rejects unknown fields, invalid IDs, malformed versions and non-allowlisted capabilities", () => {
  assert.throws(() => createExtensionManifest({ ...valid, secret: "value" }), TypeError);
  assert.throws(() => createExtensionManifest({ ...valid, extensionId: "../unsafe" }), TypeError);
  assert.throws(() => createExtensionManifest({ ...valid, version: "v1" }), TypeError);
  assert.throws(() => createExtensionManifest({ ...valid, requestedCapabilities: ["*"] }), TypeError);
  assert.throws(() => createExtensionManifest({ ...valid, requestedCapabilities: ["platform.admin"] }), TypeError);
});

test("requires explicit unique API, runtime and capability declarations", () => {
  assert.throws(() => createExtensionManifest({ ...valid, apiMajorVersions: [2, 2] }), TypeError);
  assert.throws(() => createExtensionManifest({ ...valid, runtimes: ["browser", "browser"] }), TypeError);
  assert.throws(() => createExtensionManifest({ ...valid, requestedCapabilities: ["course.read", "course.read"] }), TypeError);
});

test("rejects malformed artifact provenance and out-of-range resource limits", () => {
  assert.throws(() => createExtensionManifest({ ...valid, artifactSha256: "bad" }), TypeError);
  assert.throws(() => createExtensionManifest({ ...valid, signatureAttestationRef: "https://example.com/signature" }), TypeError);
  assert.throws(() => createExtensionManifest({ ...valid, sbomRef: "sbom://../escape" }), TypeError);
  assert.throws(() => createExtensionManifest({ ...valid, resourceLimits: { ...valid.resourceLimits, memoryMb: 4096 } }), TypeError);
});

test("requires tenant scope and approval chronology", () => {
  assert.throws(() => createExtensionManifest({ ...valid, scope: { kind: "tenant", tenantId: "" } }), TypeError);
  assert.throws(() => createExtensionManifest({ ...valid, scope: { kind: "platform", tenantId: "tenant-01" } }), TypeError);
  assert.throws(() => createExtensionManifest({ ...valid, approvedAt: "2026-11-01T00:00:00Z" }), TypeError);
});

test("allows activation only for matching tenant and independently approved publisher", () => {
  const manifest = createExtensionManifest(valid);
  assert.equal(evaluateExtensionActivation(manifest, request).allowed, true);
  assert.equal(evaluateExtensionActivation(manifest, { ...request, tenantId: "tenant-02" }).reason, "TENANT_SCOPE_MISMATCH");
  assert.equal(evaluateExtensionActivation(manifest, { ...request, approverSubject: "publisher-01" }).reason, "APPROVAL_NOT_INDEPENDENT");
  assert.equal(evaluateExtensionActivation(manifest, { ...request, operatorSubject: "security-reviewer" }).reason, "APPROVAL_NOT_INDEPENDENT");
});

test("fails closed for stale approval, wrong API, wrong runtime and non-approved lifecycle", () => {
  const manifest = createExtensionManifest(valid);
  assert.equal(evaluateExtensionActivation(manifest, { ...request, asOf: "2026-12-22T12:20:00Z" }).reason, "APPROVAL_EXPIRED");
  assert.equal(evaluateExtensionActivation(manifest, { ...request, apiMajorVersion: 3 }).reason, "API_MAJOR_UNSUPPORTED");
  assert.equal(evaluateExtensionActivation(manifest, { ...request, runtime: "webworker" }).reason, "RUNTIME_UNSUPPORTED");
  const draft = createExtensionManifest({ ...valid, status: "draft", approvedAt: undefined });
  assert.equal(evaluateExtensionActivation(draft, request).reason, "EXTENSION_NOT_APPROVED");
});

test("requires explicit opt-in for beta and preview extension releases", () => {
  const preview = createExtensionManifest({ ...valid, channel: "preview" });
  assert.equal(evaluateExtensionActivation(preview, request).reason, "PRERELEASE_NOT_ALLOWED");
  assert.equal(evaluateExtensionActivation(preview, { ...request, allowPrerelease: true }).allowed, true);
});

test("platform-scoped extensions cannot be activated with tenant context", () => {
  const platform = createExtensionManifest({ ...valid, scope: { kind: "platform", tenantId: null } });
  assert.equal(evaluateExtensionActivation(platform, { ...request, tenantId: null }).allowed, true);
  assert.equal(evaluateExtensionActivation(platform, request).reason, "PLATFORM_SCOPE_MISMATCH");
});
