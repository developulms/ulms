const test = require("node:test");
const assert = require("node:assert/strict");
const { MadOverviewService } = require("../dist/platform-admin/mad-overview.service");

const principal = {
  subjectId: "platform-admin-1", tenantIds: ["tenant-a"],
  authenticationContext: { acr: "urn:ulms:platform-admin:mfa", amr: ["pwd", "otp"], authTime: Math.floor(Date.now() / 1000) }
};
const counts = {
  countActivePlatformGrants: 3,
  countPendingApprovals: 2,
  countActiveTenantMemberships: 17,
  tenantLifecycleCounts: { total: 10, provisioning: 1, active: 7, suspended: 1, archived: 1 },
  countRecentlyCreatedTenants: 2,
  countRecordedTenantActivityEvents: 12,
  demoDatasetCounts: { total: 4, enabled: 2, disabled: 2, hidden: 1, visible: 3, test: 3, sandbox: 1 },
  platformAdminActionCounts: { success: 10, denied: 2, failure: 1 }
};
function setup({ grant = true, auditFails = false } = {}) {
  const calls = { metrics: 0, audits: [] };
  const repository = Object.fromEntries(Object.entries(counts).map(([key, value]) => [key, async () => { calls.metrics += 1; return value; }]));
  repository.appendAudit = async event => { calls.audits.push(event); if (auditFails) throw new Error("audit unavailable"); };
  const audit = { hasGrant: async () => grant };
  const mongo = { withTransaction: async callback => callback({ inTransaction: () => true }) };
  return { service: new MadOverviewService(mongo, audit, repository), calls };
}
function withPolicy(callback) {
  const previousAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  const previousAge = process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS;
  process.env.OIDC_PLATFORM_ADMIN_ACR = "urn:ulms:platform-admin:mfa";
  process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS = "300";
  return Promise.resolve().then(callback).finally(() => {
    if (previousAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR; else process.env.OIDC_PLATFORM_ADMIN_ACR = previousAcr;
    if (previousAge === undefined) delete process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS; else process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS = previousAge;
  });
}
test("MAD returns verified aggregate-only operational metrics and writes integrity-protected audit evidence", () => withPolicy(async () => {
  const { service, calls } = setup();
  const result = await service.read({ principal, requestId: "mad-request-1" });
  assert.equal(result.status, "ready");
  assert.equal(result.activePlatformGrants, 3);
  assert.equal(result.pendingPlatformApprovals, 2);
  assert.equal(result.activeTenantMemberships, 17);
  assert.deepEqual(result.tenantActivity, { totalTenants: 10, provisioning: 1, active: 7, suspended: 1, archived: 1, createdLast24Hours: 2, recordedActivityEventsLast24Hours: 12 });
  assert.deepEqual(result.demoDatasets, counts.demoDatasetCounts);
  assert.deepEqual(result.platformAdminActions, counts.platformAdminActionCounts);
  assert.equal(calls.metrics, 8);
  assert.equal(calls.audits.length, 1);
  assert.equal(calls.audits[0].operation, "platform.mad.overview.read");
  assert.equal(calls.audits[0].outcome, "SUCCESS");
  assert.match(calls.audits[0].integrityHash, /^[a-f0-9]{64}$/);
}));
test("MAD denies access without audit.read and does not query aggregate metrics", () => withPolicy(async () => {
  const { service, calls } = setup({ grant: false });
  await assert.rejects(service.read({ principal }), error => error.status === 403);
  assert.equal(calls.metrics, 0);
  assert.equal(calls.audits[0].outcome, "DENIED");
}));
test("MAD denies expired MFA step-up without reading aggregate metrics", () => withPolicy(async () => {
  const { service, calls } = setup();
  const stale = { ...principal, authenticationContext: { ...principal.authenticationContext, authTime: 1 } };
  await assert.rejects(service.read({ principal: stale }), error => error.status === 403);
  assert.equal(calls.metrics, 0);
  assert.equal(calls.audits[0].outcome, "DENIED");
}));
test("MAD fails closed if aggregate metrics are inconsistent", () => withPolicy(async () => {
  const { service } = setup();
  const invalid = { ...counts.demoDatasetCounts, enabled: 9 };
  const repo = { ...Object.fromEntries(Object.entries(counts).map(([key, value]) => [key, async () => value])), demoDatasetCounts: async () => invalid, appendAudit: async () => {} };
  const audit = { hasGrant: async () => true };
  const mongo = { withTransaction: async callback => callback({}) };
  const calls = [];
  repo.appendAudit = async event => calls.push(event);
  await assert.rejects(new MadOverviewService(mongo, audit, repo).read({ principal }), error => error.status === 503);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].outcome, "FAILURE");
}));
test("MAD fails closed when aggregate subtotals exceed their verified ceilings", () => withPolicy(async () => {
  const { service } = setup();
  const oversized = {
    ...counts,
    demoDatasetCounts: { ...counts.demoDatasetCounts, total: 100_001, enabled: 100_000, disabled: 1, hidden: 50_000, visible: 50_001, test: 50_000, sandbox: 50_001 },
  };
  const repository = Object.fromEntries(Object.entries(oversized).map(([key, value]) => [key, async () => value]));
  repository.appendAudit = async () => {};
  const audit = { hasGrant: async () => true };
  const mongo = { withTransaction: async callback => callback({}) };
  await assert.rejects(new MadOverviewService(mongo, audit, repository).read({ principal }), error => error.status === 503);
}));

test("MAD fails closed when audit evidence cannot be persisted", () => withPolicy(async () => {
  const { service } = setup({ auditFails: true });
  await assert.rejects(service.read({ principal }), error => error.status === 503);
}));

test("MAD fails closed when tenant lifecycle status counts do not reconcile to the tenant registry total", () => withPolicy(async () => {
  const { service } = setup();
  const repository = Object.fromEntries(Object.entries(counts).map(([key, value]) => [key, async () => key === "tenantLifecycleCounts" ? { ...value, active: 99 } : value]));
  repository.appendAudit = async () => {};
  const audit = { hasGrant: async () => true };
  const mongo = { withTransaction: async callback => callback({}) };
  await assert.rejects(new MadOverviewService(mongo, audit, repository).read({ principal }), error => error.status === 503);
}));
