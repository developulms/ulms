const test = require("node:test");
const assert = require("node:assert/strict");
const { ForbiddenException, ServiceUnavailableException } = require("@nestjs/common");
const { NoticeAudienceRecipientResolver } = require("../dist/notifications/notice-audience-recipient-resolver");

function setup(rows, tenantId = "university-a") {
  const calls = [];
  const sessions = [];
  const resolver = new NoticeAudienceRecipientResolver({
    forCollection(name) {
      assert.equal(name, "tenant_memberships");
      return {
        find(filter, session) {
          calls.push(filter);
          sessions.push(session);
          return {
            sort() { return this; },
            limit(value) { calls.push({ limit: value }); return this; },
            async toArray() { return rows; }
          };
        }
      };
    }
  }, { require: () => ({ tenantId, subjectId: "admin-1" }) });
  return { resolver, calls, sessions };
}

const audience = {
  _id: "policy-1", tenantId: "university-a", noticeId: "notice-1",
  matchMode: "any", roleCodes: ["student"], cohortIds: [], userIds: ["user-3"]
};

test("resolves only active tenant membership matches and returns stable unique subjects", async () => {
  const { resolver, calls } = setup([
    { tenantId: "university-a", subjectId: "user-2", status: "active", roles: ["student"] },
    { tenantId: "university-a", subjectId: "user-3", status: "active", roles: ["staff"] },
    { tenantId: "university-a", subjectId: "user-4", status: "suspended", roles: ["student"] },
    { tenantId: "university-a", subjectId: { $ne: null }, status: "active", roles: ["student"] },
    { tenantId: "university-b", subjectId: "user-5", status: "active", roles: ["student"] }
  ]);
  assert.deepEqual(await resolver.resolve(audience), ["user-2", "user-3"]);
  assert.deepEqual(calls[0], {
    tenantId: "university-a",
    status: "active",
    $or: [{ roles: { $in: ["student"] } }, { subjectId: { $in: ["user-3"] } }]
  });
  assert.deepEqual(calls[1], { limit: 5001 });
});

test("never returns malformed persisted membership subject identifiers", async () => {
  const { resolver } = setup([
    { tenantId: "university-a", subjectId: { $ne: null }, status: "active", roles: ["student"] },
    { tenantId: "university-a", subjectId: "", status: "active", roles: ["student"] }
  ]);
  await assert.rejects(
    resolver.resolve({ ...audience, userIds: [] }),
    error => error instanceof ServiceUnavailableException &&
      /no active tenant members/.test(error.message)
  );
});

test("malformed or oversized persisted role assignments cannot qualify a recipient", async () => {
  const malformed = setup([
    { tenantId: "university-a", subjectId: "user-object-role", status: "active", roles: ["student", { $ne: null }] },
    { tenantId: "university-a", subjectId: "user-invalid-role", status: "active", roles: ["student", "Not A Role"] },
    { tenantId: "university-a", subjectId: "user-oversized-roles", status: "active", roles: Array.from({ length: 201 }, () => "student") }
  ]);
  await assert.rejects(
    malformed.resolver.resolve({ ...audience, userIds: [] }),
    error => error instanceof ServiceUnavailableException &&
      /no active tenant members/.test(error.message)
  );
});

test("all mode requires every populated selector dimension", async () => {
  const { resolver } = setup([
    { tenantId: "university-a", subjectId: "user-1", status: "active", roles: ["student"] },
    { tenantId: "university-a", subjectId: "user-2", status: "active", roles: ["staff"] }
  ]);
  assert.deepEqual(await resolver.resolve({ ...audience, matchMode: "all", userIds: ["user-1"] }), ["user-1"]);
});

test("fails closed when cohort selectors cannot be resolved", async () => {
  const { resolver, calls } = setup([]);
  await assert.rejects(
    resolver.resolve({ ...audience, cohortIds: ["cohort-2026-a"] }),
    ServiceUnavailableException
  );
  assert.equal(calls.length, 0);
});

test("fails closed for empty or oversized audiences", async () => {
  const empty = setup([]);
  await assert.rejects(
    empty.resolver.resolve({ ...audience, roleCodes: [], userIds: [] }),
    ServiceUnavailableException
  );
  const oversized = setup(Array.from({ length: 5001 }, (_, index) => ({
    subjectId: "user-" + index, status: "active", roles: ["student"]
  })));
  await assert.rejects(oversized.resolver.resolve(audience), ServiceUnavailableException);
});


test("fails closed when explicit selectors resolve to no active tenant members", async () => {
  const { resolver } = setup([]);
  await assert.rejects(
    resolver.resolve(audience),
    error => error instanceof ServiceUnavailableException &&
      /no active tenant members/.test(error.message)
  );
});

test("rejects an audience policy outside the authenticated tenant before querying memberships", async () => {
  const { resolver, calls } = setup([], "university-b");
  await assert.rejects(
    resolver.resolve(audience),
    ForbiddenException
  );
  assert.equal(calls.length, 0);
});

test("fails closed on malformed, duplicate or oversized persisted selectors before membership queries", async () => {
  const invalidPolicies = [
    { ...audience, roleCodes: [ { $ne: null } ] },
    { ...audience, userIds: ["user-3", "user-3"] },
    { ...audience, roleCodes: Array.from({ length: 201 }, (_, index) => "role-" + index) },
    { ...audience, userIds: [" user-3"] },
    { ...audience, cohortIds: [null] },
    { ...audience, roleCodes: [], userIds: [], cohortIds: [] }
  ];
  for (const policy of invalidPolicies) {
    const { resolver, calls } = setup([]);
    await assert.rejects(resolver.resolve(policy), ServiceUnavailableException);
    assert.equal(calls.length, 0);
  }
});

test("uses the caller transaction session for tenant membership resolution", async () => {
  const { resolver, sessions } = setup([
    { tenantId: "university-a", subjectId: "user-2", status: "active", roles: ["student"] }
  ]);
  const session = { id: "notice-transaction" };
  await resolver.resolve(audience, session);
  assert.equal(sessions[0], session);
});
