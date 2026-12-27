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
