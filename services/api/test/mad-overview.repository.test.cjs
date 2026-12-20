const test = require("node:test");
const assert = require("node:assert/strict");
const { MadOverviewRepository } = require("../dist/platform-admin/mad-overview.repository");

test("MAD repository bounds every dashboard count query and preserves the transaction session", async () => {
  const session = { id: "transaction-session" };
  const calls = [];
  const values = new Map([
    ["platform_admin_grants", 2],
    ["platform_demo_data_approvals", 3],
    ["tenant_memberships", 4],
    ["platform_demo_datasets", 5],
    ["platform_audit_events", 6]
  ]);
  const database = {
    collection(name) {
      return {
        countDocuments: async (filter, options) => {
          calls.push({ name, filter, options });
          return values.get(name);
        },
        aggregate: () => { throw new Error("Unbounded aggregate must not be used by MAD"); },
        insertOne: async () => ({ acknowledged: true })
      };
    }
  };
  const repository = new MadOverviewRepository({ db: database });
  const now = new Date("2026-12-20T00:00:00.000Z");
  const since = new Date("2026-12-19T00:00:00.000Z");

  assert.equal(await repository.countActivePlatformGrants(now, session), 2);
  assert.equal(await repository.countPendingApprovals(now, "admin-1", session), 3);
  assert.equal(await repository.countActiveTenantMemberships(session), 4);
  assert.deepEqual(await repository.demoDatasetCounts(session), {
    total: 5, enabled: 5, disabled: 5, hidden: 5, visible: 5, test: 5, sandbox: 5
  });
  assert.deepEqual(await repository.platformAdminActionCounts(since, session), {
    success: 6, denied: 6, failure: 6
  });

  assert.equal(calls.length, 13, "three scalar counts, seven dataset counts and three action counts are issued");
  for (const call of calls) {
    assert.equal(call.options.session, session);
    assert.equal(call.options.maxTimeMS, 5_000);
    assert.equal(call.options.limit, call.name === "tenant_memberships" ? 1_000_001 : 100_001);
  }
  assert.deepEqual(calls.filter(call => call.name === "platform_demo_datasets").map(call => call.filter), [
    {}, { enabled: true }, { enabled: false }, { hidden: true }, { hidden: false },
    { environment: "TEST" }, { environment: "SANDBOX" }
  ]);
  const actionCalls = calls.filter(call => call.name === "platform_audit_events");
  assert.equal(actionCalls.length, 3);
  for (const call of actionCalls) {
    assert.equal(call.filter.actorType, "platform-admin");
    assert.deepEqual(call.filter.occurredAt, { $gte: since });
    assert.equal(call.filter.outcome.$in.length, 2);
  }
});
