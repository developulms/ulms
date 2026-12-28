const test = require("node:test");
const assert = require("node:assert/strict");
const { ForbiddenException, ServiceUnavailableException } = require("@nestjs/common");
const { AnnouncementAudienceResolver } = require("../dist/announcements/announcement-audience-resolver");

const tenantId = "tenant-a";
const scopes = [
  { kind: "ROLE", tenantId, targetId: "STUDENT" },
  { kind: "USER", tenantId, targetId: "user-3" }
];

function setup(rows) {
  const calls = [];
  const session = { id: "publish-session" };
  const resolver = new AnnouncementAudienceResolver({
    forCollection(name) {
      assert.equal(name, "tenant_memberships");
      return {
        find(filter, activeSession) {
          calls.push({ filter, session: activeSession });
          return {
            sort() { return this; },
            limit(value) { calls.push({ limit: value }); return this; },
            async toArray() { return rows; }
          };
        }
      };
    }
  }, { require: () => ({ tenantId, subjectId: "operator-a" }) });
  return { resolver, calls, session };
}

test("resolves only active role/user matches in the trusted tenant and binds the transaction session", async () => {
  const f = setup([
    { tenantId, subjectId: "student-1", status: "active", roles: ["STUDENT"] },
    { tenantId, subjectId: "user-3", status: "active", roles: ["STAFF"] },
    { tenantId, subjectId: "suspended-1", status: "suspended", roles: ["STUDENT"] },
    { tenantId: "tenant-b", subjectId: "foreign-1", status: "active", roles: ["STUDENT"] }
  ]);
  assert.deepEqual(await f.resolver.resolve(scopes, f.session), ["student-1", "user-3"]);
  assert.deepEqual(f.calls[0], {
    filter: { tenantId, status: "active", $or: [{ roles: { $in: ["STUDENT"] } }, { subjectId: { $in: ["user-3"] } }] },
    session: f.session
  });
  assert.deepEqual(f.calls[1], { limit: 5001 });
});

test("rejects foreign tenant and unsupported cohort, department, campus or tenant-wide scopes", async () => {
  const f = setup([]);
  await assert.rejects(f.resolver.resolve([{ kind: "ROLE", tenantId: "tenant-b", targetId: "STUDENT" }]), ForbiddenException);
  for (const kind of ["TENANT", "COHORT", "DEPARTMENT", "CAMPUS"]) {
    await assert.rejects(f.resolver.resolve([{ kind, tenantId, targetId: kind === "TENANT" ? undefined : "target-1" }]), ServiceUnavailableException);
  }
  assert.equal(f.calls.length, 0);
});

test("fails closed for empty, oversized and zero-recipient audiences", async () => {
  await assert.rejects(setup([]).resolver.resolve([]), ServiceUnavailableException);
  const empty = setup([]);
  await assert.rejects(empty.resolver.resolve(scopes), /no active tenant members/);
  const large = setup(Array.from({ length: 5001 }, (_, index) => ({
    tenantId, subjectId: "member-" + index, status: "active", roles: ["STUDENT"]
  })));
  await assert.rejects(large.resolver.resolve([{ kind: "ROLE", tenantId, targetId: "STUDENT" }]), /safe batch limit/);
});


test("rejects malformed persisted subject identifiers and role arrays at the recipient boundary", async () => {
  const rows = [
    { tenantId, subjectId: "", status: "active", roles: ["STUDENT"] },
    { tenantId, subjectId: {}, status: "active", roles: ["STUDENT"] },
    { tenantId, subjectId: "malformed-role-object", status: "active", roles: [{ code: "STUDENT" }] },
    { tenantId, subjectId: "malformed-role-string", status: "active", roles: ["STUDENT ", "STAFF"] },
    { tenantId, subjectId: "oversized-roles", status: "active", roles: Array.from({ length: 201 }, () => "STUDENT") },
    { tenantId, subjectId: "valid-student", status: "active", roles: ["STUDENT"] }
  ];
  const f = setup(rows);
  assert.deepEqual(
    await f.resolver.resolve([{ kind: "ROLE", tenantId, targetId: "STUDENT" }]),
    ["valid-student"]
  );
});

test("rejects malformed audience selector identifiers before querying memberships", async () => {
  const f = setup([]);
  await assert.rejects(
    f.resolver.resolve([{ kind: "USER", tenantId, targetId: " " }]),
    ServiceUnavailableException
  );
  assert.equal(f.calls.length, 0);
});


test("does not execute accessors or proxy traps on persisted membership records or role arrays", async () => {
  let subjectGetterCalled = false;
  const accessorSubject = { tenantId, status: "active", roles: ["STUDENT"] };
  Object.defineProperty(accessorSubject, "subjectId", {
    enumerable: true, get() { subjectGetterCalled = true; return "forged-student"; }
  });

  let rolesGetterCalled = false;
  const accessorRoles = { tenantId, subjectId: "accessor-roles", status: "active" };
  Object.defineProperty(accessorRoles, "roles", {
    enumerable: true, get() { rolesGetterCalled = true; return ["STUDENT"]; }
  });

  let proxyTrapCalled = false;
  const proxiedMembership = new Proxy({
    tenantId, subjectId: "proxied-membership", status: "active", roles: ["STUDENT"]
  }, { get() { proxyTrapCalled = true; throw new Error("membership getter trap"); } });

  let roleTrapCalled = false;
  const proxiedRoles = new Proxy(["STUDENT"], {
    get() { roleTrapCalled = true; throw new Error("role getter trap"); }
  });

  const sparseRoles = ["STUDENT"];
  sparseRoles.length = 2;

  const f = setup([
    accessorSubject,
    accessorRoles,
    proxiedMembership,
    { tenantId, subjectId: "proxied-roles", status: "active", roles: proxiedRoles },
    { tenantId, subjectId: "sparse-roles", status: "active", roles: sparseRoles },
    { tenantId, subjectId: "valid-user", status: "active", roles: [] }
  ]);
  await assert.rejects(
    f.resolver.resolve([{ kind: "ROLE", tenantId, targetId: "STUDENT" }]),
    /no active tenant members/
  );
  assert.equal(subjectGetterCalled, false);
  assert.equal(rolesGetterCalled, false);
  assert.equal(proxyTrapCalled, false);
  assert.equal(roleTrapCalled, false);
});

test("allows a direct explicit user match when a membership has no role assignments", async () => {
  const f = setup([{ tenantId, subjectId: "user-3", status: "active" }]);
  assert.deepEqual(
    await f.resolver.resolve([{ kind: "USER", tenantId, targetId: "user-3" }]),
    ["user-3"]
  );
});
