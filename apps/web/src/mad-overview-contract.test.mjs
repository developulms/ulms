import test from "node:test";
import assert from "node:assert/strict";
import { isDashboardOverview, isHealthLiveness, isHealthReadiness } from "./mad-overview-contract.mjs";

const valid = {
  status: "ready",
  generatedAt: "2026-12-11T12:00:00.000Z",
  activePlatformGrants: 4,
  pendingPlatformApprovals: 2,
  activeTenantMemberships: 9,
  tenantActivity: { totalTenants: 4, provisioning: 1, active: 2, suspended: 1, archived: 0, createdLast24Hours: 2, recordedActivityEventsLast24Hours: 7 },
  demoDatasets: { total: 6, enabled: 4, disabled: 2, hidden: 1, visible: 5, test: 4, sandbox: 2 },
  platformAdminActions: { success: 12, denied: 3, failure: 1 }
};

test("accepts a complete consistent MAD aggregate", () => {
  assert.equal(isDashboardOverview(valid), true);
});
test("rejects absent, array and invalid readiness payloads", () => {
  assert.equal(isDashboardOverview(null), false);
  assert.equal(isDashboardOverview([]), false);
  assert.equal(isDashboardOverview({ ...valid, status: "loading" }), false);
  assert.equal(isDashboardOverview({ ...valid, generatedAt: "not-a-date" }), false);
});
test("rejects missing, negative, fractional and unsafe metric counts", () => {
  for (const value of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1, "4", null]) {
    assert.equal(isDashboardOverview({ ...valid, activePlatformGrants: value }), false);
  }
  assert.equal(isDashboardOverview({ ...valid, demoDatasets: { ...valid.demoDatasets, hidden: undefined } }), false);
});
test("rejects inconsistent dataset status and environment totals", () => {
  assert.equal(isDashboardOverview({ ...valid, demoDatasets: { ...valid.demoDatasets, enabled: 3 } }), false);
  assert.equal(isDashboardOverview({ ...valid, demoDatasets: { ...valid.demoDatasets, visible: 4 } }), false);
  assert.equal(isDashboardOverview({ ...valid, demoDatasets: { ...valid.demoDatasets, sandbox: 1 } }), false);
});
test("does not mutate the source response", () => {
  const before = JSON.stringify(valid);
  isDashboardOverview(valid);
  assert.equal(JSON.stringify(valid), before);
});

test("requires an explicit UTC ISO timestamp and rejects impossible calendar values", () => {
  for (const generatedAt of [
    "2026-12-11",
    "2026-12-11T12:00:00",
    "2026-12-11T12:00:00+01:00",
    "not-a-date",
    "2026-02-30T12:00:00.000Z",
    "2026-12-11T25:00:00.000Z"
  ]) {
    assert.equal(isDashboardOverview({ ...valid, generatedAt }), false, generatedAt);
  }
  assert.equal(isDashboardOverview({ ...valid, generatedAt: "2026-12-11T12:00:00Z" }), true);
  assert.equal(isDashboardOverview({ ...valid, generatedAt: "2026-12-11T12:00:00.123Z" }), true);
});


test("MAD clears prior administrator aggregates before requesting a refreshed session view", async () => {
  const { readFile } = await import("node:fs/promises");
  const component = await readFile(new URL("./MadOperationsOverview.tsx", import.meta.url), "utf8");
  const refreshStart = component.slice(component.indexOf("const refresh = useCallback"), component.indexOf("useEffect(() =>", component.indexOf("const refresh = useCallback")));
  assert.ok(refreshStart.indexOf("setOverview(null)") < refreshStart.indexOf("fetch(API_BASE + '/platform/mad/overview'"));
  assert.match(refreshStart, /credentials: 'omit', cache: 'no-store'/);
  assert.match(refreshStart, /sequence !== requestSequence.current/);
});

test("rejects inconsistent tenant lifecycle totals and unsafe activity counters", () => {
  assert.equal(isDashboardOverview({ ...valid, tenantActivity: { ...valid.tenantActivity, active: 4 } }), false);
  assert.equal(isDashboardOverview({ ...valid, tenantActivity: { ...valid.tenantActivity, createdLast24Hours: 5 } }), false);
  assert.equal(isDashboardOverview({ ...valid, tenantActivity: { ...valid.tenantActivity, recordedActivityEventsLast24Hours: -1 } }), false);
});

test("accepts only exact live and ready health-check payloads", () => {
  assert.equal(isHealthLiveness({ status: "ok", service: "ulms-api" }), true);
  assert.equal(isHealthLiveness({ status: "ok", service: "other-api" }), false);
  assert.equal(isHealthLiveness({ status: "ok", service: "ulms-api", tenantId: "tenant-a" }), false);
  assert.equal(isHealthReadiness({ status: "ready", database: "connected", authentication: "configured" }), true);
  assert.equal(isHealthReadiness({ status: "ready", database: "connected", authentication: "missing" }), false);
  assert.equal(isHealthReadiness({ status: "ready", database: "connected", authentication: "configured", secret: "no" }), false);
  assert.equal(isHealthReadiness({ status: "ready", database: "connected" }), false);
});

test("MAD polls no-store liveness and readiness endpoints without credentials and ignores stale results", async () => {
  const { readFile } = await import("node:fs/promises");
  const component = await readFile(new URL("./MadOperationsOverview.tsx", import.meta.url), "utf8");
  const health = component.slice(component.indexOf("const refreshHealth"), component.indexOf("const refresh = useCallback"));
  assert.match(health, /request\("\/health\/live"\)/);
  assert.match(health, /request\("\/health\/ready"\)/);
  assert.match(health, /credentials: "omit", cache: "no-store"/);
  assert.match(health, /sequence !== requestSequence.current/);
  assert.doesNotMatch(health, /Authorization/);
});
