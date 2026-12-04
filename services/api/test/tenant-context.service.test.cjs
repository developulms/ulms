const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");

test("tenant context requires a bounded tenant and subject identity", () => {
  const service = new TenantContextService();
  for (const context of [
    null,
    {},
    { tenantId: "", subjectId: "user-1" },
    { tenantId: "tenant-a", subjectId: " user-1" },
    { tenantId: "t".repeat(129), subjectId: "user-1" }
  ]) {
    assert.throws(() => service.run(context, () => undefined), /valid tenant and subject/);
  }
});

test("tenant context rejects a principal that does not authorize its tenant or subject", () => {
  const service = new TenantContextService();
  assert.throws(() => service.run({
    tenantId: "tenant-a",
    subjectId: "user-1",
    principal: { subjectId: "user-2", tenantIds: ["tenant-a"] }
  }, () => undefined), /does not authorize/);
  assert.throws(() => service.run({
    tenantId: "tenant-a",
    subjectId: "user-1",
    principal: { subjectId: "user-1", tenantIds: ["tenant-b"] }
  }, () => undefined), /does not authorize/);
});

test("tenant context stores an immutable principal snapshot", () => {
  const service = new TenantContextService();
  const source = {
    tenantId: "tenant-a",
    subjectId: "user-1",
    principal: {
      subjectId: "user-1",
      tenantIds: ["tenant-a"],
      roles: ["lecturer"],
      permissions: ["course.read"],
      attributes: { faculty: "science" }
    }
  };

  service.run(source, () => {
    const current = service.require();
    assert.equal(Object.isFrozen(current), true);
    assert.equal(Object.isFrozen(current.principal), true);
    assert.equal(Object.isFrozen(current.principal.tenantIds), true);
    assert.equal(Object.isFrozen(current.principal.roles), true);
    assert.equal(Object.isFrozen(current.principal.permissions), true);
    assert.equal(Object.isFrozen(current.principal.attributes), true);
    assert.equal(current.tenantId, "tenant-a");
    assert.equal(service.tenantId, "tenant-a");
  });

  source.principal.tenantIds.push("tenant-b");
  source.principal.roles[0] = "platform-admin";
  source.principal.attributes.faculty = "law";
  assert.deepEqual(source.principal.tenantIds, ["tenant-a", "tenant-b"]);
  service.run({
    tenantId: "tenant-a",
    subjectId: "user-1",
    principal: { subjectId: "user-1", tenantIds: ["tenant-a"] }
  }, () => assert.deepEqual(service.require().principal.tenantIds, ["tenant-a"]));
});

test("nested and asynchronous tenant contexts remain isolated", async () => {
  const service = new TenantContextService();
  await service.run({ tenantId: "tenant-a", subjectId: "user-a" }, async () => {
    assert.equal(service.tenantId, "tenant-a");
    await service.run({ tenantId: "tenant-b", subjectId: "user-b" }, async () => {
      await Promise.resolve();
      assert.equal(service.tenantId, "tenant-b");
    });
    await Promise.resolve();
    assert.equal(service.tenantId, "tenant-a");
  });
  assert.throws(() => service.require(), /Tenant context is required/);
});
