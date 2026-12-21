const test = require("node:test");
const assert = require("node:assert/strict");
const { createSdkReleaseManifest, evaluateSdkCompatibility } = require("../dist/developer/sdk-compatibility-policy");

const valid = {
  packageName: "@ulms/sdk-web",
  version: "1.4.2",
  channel: "stable",
  status: "active",
  apiMajorVersions: [1, 2],
  runtimes: [
    { name: "browser", minVersion: "120.0.0", maxVersionExclusive: "140.0.0" },
    { name: "node", minVersion: "20.19.0" }
  ],
  integrity: "sha512-" + "A".repeat(86) + "==",
  publishedAt: "2026-11-01T00:00:00Z"
};
const request = {
  runtime: "browser", runtimeVersion: "130.0.0",
  apiMajorVersion: 2, asOf: "2026-12-22T00:00:00Z"
};

test("creates immutable SDK release manifest and nested compatibility ranges", () => {
  const manifest = createSdkReleaseManifest(valid);
  assert.equal(manifest.schemaVersion, 1);
  assert.equal(Object.isFrozen(manifest), true);
  assert.equal(Object.isFrozen(manifest.runtimes), true);
  assert.equal(Object.isFrozen(manifest.runtimes[0]), true);
  assert.equal(Object.isFrozen(manifest.apiMajorVersions), true);
});

test("rejects unknown fields, invalid package names, versions and artifact integrity", () => {
  assert.throws(() => createSdkReleaseManifest({ ...valid, token: "secret" }), TypeError);
  assert.throws(() => createSdkReleaseManifest({ ...valid, packageName: "sdk-web" }), TypeError);
  assert.throws(() => createSdkReleaseManifest({ ...valid, version: "v1" }), TypeError);
  assert.throws(() => createSdkReleaseManifest({ ...valid, integrity: "sha256-not-a-digest" }), TypeError);
});

test("requires unique API majors and non-overlapping valid runtime ranges", () => {
  assert.throws(() => createSdkReleaseManifest({ ...valid, apiMajorVersions: [2, 2] }), TypeError);
  assert.throws(() => createSdkReleaseManifest({ ...valid, apiMajorVersions: [] }), TypeError);
  assert.throws(() => createSdkReleaseManifest({ ...valid, runtimes: [{ name: "browser", minVersion: "130.0.0", maxVersionExclusive: "120.0.0" }] }), TypeError);
  assert.throws(() => createSdkReleaseManifest({ ...valid, runtimes: [{ name: "browser", minVersion: "120.0.0" }, { name: "browser", minVersion: "121.0.0" }] }), TypeError);
});

test("accepts supported runtime and API major and rejects incompatible consumers", () => {
  const manifest = createSdkReleaseManifest(valid);
  assert.deepEqual(evaluateSdkCompatibility(manifest, request), {
    compatible: true, packageName: "@ulms/sdk-web", sdkVersion: "1.4.2", reasons: []
  });
  assert.equal(evaluateSdkCompatibility(manifest, { ...request, runtimeVersion: "119.0.0" }).reasons.includes("runtime_below_minimum"), true);
  assert.equal(evaluateSdkCompatibility(manifest, { ...request, runtimeVersion: "140.0.0" }).reasons.includes("runtime_at_or_above_exclusive_maximum"), true);
  assert.equal(evaluateSdkCompatibility(manifest, { ...request, apiMajorVersion: 3 }).reasons.includes("api_major_unsupported"), true);
  assert.equal(evaluateSdkCompatibility(manifest, { ...request, runtime: "react-native" }).reasons.includes("runtime_unsupported"), true);
});

test("revalidates supplied manifests and rejects use before publication", () => {
  const manifest = createSdkReleaseManifest(valid);
  assert.throws(() => evaluateSdkCompatibility({ ...manifest, runtimes: [{ name: "browser", minVersion: "1.0.0" }], untrusted: true }, request), TypeError);
  assert.equal(evaluateSdkCompatibility(manifest, { ...request, asOf: "2026-10-01T00:00:00Z" }).reasons.includes("release_not_yet_published"), true);
});

test("requires explicit opt-in for preview channels", () => {
  const manifest = createSdkReleaseManifest({ ...valid, channel: "preview" });
  assert.equal(evaluateSdkCompatibility(manifest, request).compatible, false);
  assert.equal(evaluateSdkCompatibility(manifest, { ...request, allowPrerelease: true }).compatible, true);
});

test("honors deprecation support boundary and retirement", () => {
  const deprecated = createSdkReleaseManifest({
    ...valid, status: "deprecated", deprecatedAt: "2026-12-01T00:00:00Z",
    supportUntil: "2027-01-01T00:00:00Z"
  });
  assert.equal(evaluateSdkCompatibility(deprecated, request).compatible, true);
  assert.equal(evaluateSdkCompatibility(deprecated, { ...request, asOf: "2027-01-02T00:00:00Z" }).reasons.includes("support_period_ended"), true);
  const retired = createSdkReleaseManifest({
    ...valid, status: "retired", retiredAt: "2026-12-15T00:00:00Z",
    supportUntil: "2026-12-14T00:00:00Z"
  });
  assert.equal(evaluateSdkCompatibility(retired, request).reasons.includes("release_retired"), true);
});

test("rejects malformed or temporally inconsistent lifecycle metadata", () => {
  assert.throws(() => createSdkReleaseManifest({ ...valid, status: "deprecated", deprecatedAt: "2026-12-01T00:00:00Z" }), TypeError);
  assert.throws(() => createSdkReleaseManifest({ ...valid, status: "deprecated", deprecatedAt: "2026-10-01T00:00:00Z", supportUntil: "2027-01-01T00:00:00Z" }), TypeError);
  assert.throws(() => createSdkReleaseManifest({ ...valid, status: "retired", retiredAt: "2027-02-01T00:00:00Z", supportUntil: "2027-03-01T00:00:00Z" }), TypeError);
  assert.throws(() => createSdkReleaseManifest({ ...valid, publishedAt: "not-a-date" }), TypeError);
});
