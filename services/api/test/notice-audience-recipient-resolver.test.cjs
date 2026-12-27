const test = require("node:test");
const assert = require("node:assert/strict");
const { ForbiddenException, ServiceUnavailableException } = require("@nestjs/common");
const { NoticeAudienceRecipientResolver } = require("../dist/notifications/notice-audience-recipient-resolver");

function setup(rows, tenantId = "university-a") {
  const calls = [];
  const resolver = new NoticeAudienceRecipientResolver({
    forCollection(name) {
      assert.equal(name, "tenant_memberships");
      return {
        find(filter) {
          calls.push(filter);
          return {
            sort() { return this; },
            limit(value) { calls.push({ limit: value }); return this; },
            async toArray() { return rows; }
          };
        }
      };
    }
  }, { require: () => ({ tenantId, subjectId: "admin-1" }) });
  return { resolver, calls };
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


test("fails closed when Proxy reflection traps throw", async () => {
  const { resolver, calls } = setup([]);
  let trapCalls = 0;
  const hostile = new Proxy(audience, {
    ownKeys() {
      trapCalls += 1;
      throw new Error("ownKeys trap failure");
    }
  });
  await assert.rejects(resolver.resolve(hostile), ServiceUnavailableException);
  assert.equal(trapCalls, 1);
  assert.equal(calls.length, 0);
});

test("rejects accessor-backed and sparse selector arrays without invoking getters", async () => {
  const { resolver, calls } = setup([]);
  let getterCalls = 0;
  const accessorValues = ["student"];
  Object.defineProperty(accessorValues, "0", {
    enumerable: true, configurable: true,
    get() { getterCalls += 1; return "student"; }
  });
  await assert.rejects(
    resolver.resolve({ ...audience, roleCodes: accessorValues }),
    ServiceUnavailableException
  );
  await assert.rejects(
    resolver.resolve({ ...audience, roleCodes: new Array(1) }),
    ServiceUnavailableException
  );
  assert.equal(getterCalls, 0);
  assert.equal(calls.length, 0);
});

test("rejects oversized and decorated selector arrays before membership queries", async () => {
  const { resolver, calls } = setup([]);
  await assert.rejects(
    resolver.resolve({ ...audience, roleCodes: Array.from({ length: 501 }, () => "student") }),
    ServiceUnavailableException
  );
  const decorated = ["student"];
  decorated.extra = "staff";
  await assert.rejects(
    resolver.resolve({ ...audience, roleCodes: decorated }),
    ServiceUnavailableException
  );
  assert.equal(calls.length, 0);
});

test("rejects unknown policy properties and malformed tenant identifiers", async () => {
  const { resolver, calls } = setup([]);
  await assert.rejects(
    resolver.resolve({ ...audience, tenantId: " university-a" }),
    ServiceUnavailableException
  );
  await assert.rejects(
    resolver.resolve({ ...audience, unexpected: true }),
    ServiceUnavailableException
  );
  assert.equal(calls.length, 0);
});

test("snapshots and deduplicates selector identifiers before querying memberships", async () => {
  const { resolver, calls } = setup([
    { tenantId: "university-a", subjectId: "user-2", status: "active", roles: ["student"] }
  ]);
  assert.deepEqual(await resolver.resolve({
    ...audience, roleCodes: ["student", "student"], userIds: []
  }), ["user-2"]);
  assert.deepEqual(calls[0], {
    tenantId: "university-a", status: "active",
    $or: [{ roles: { $in: ["student"] } }]
  });
});
