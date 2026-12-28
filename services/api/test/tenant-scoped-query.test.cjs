const test = require("node:test");
const assert = require("node:assert/strict");
const { ForbiddenException } = require("@nestjs/common");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { withTenantScope } = require("../dist/tenancy/tenant-scoped-query");

function inTenant(callback) {
  const context = new TenantContextService();
  return context.run({ tenantId: "tenant-a", subjectId: "user-1" }, () => callback(context));
}

test("tenant-scoped query snapshots ordinary filters and injects trusted tenant scope", () => {
  inTenant((context) => {
    const filter = { status: "active", $or: [{ courseId: "course-1" }, { courseId: "course-2" }] };
    const scoped = withTenantScope(filter, context);
    assert.equal(scoped.tenantId, "tenant-a");
    assert.equal(scoped.status, "active");
    assert.deepEqual(scoped.$or, filter.$or);
    assert.equal(Object.hasOwn(scoped, "tenantId"), true);
    assert.equal(Object.hasOwn(filter, "tenantId"), false);
  });
});

test("tenant-scoped query rejects conflicting caller tenant scope", () => {
  inTenant((context) => {
    assert.throws(() => withTenantScope({ tenantId: "tenant-b" }, context), ForbiddenException);
    assert.equal(withTenantScope({ tenantId: "tenant-a" }, context).tenantId, "tenant-a");
  });
});

test("tenant-scoped query rejects accessor-backed filters without invoking getters", () => {
  inTenant((context) => {
    let invoked = false;
    const filter = {};
    Object.defineProperty(filter, "tenantId", {
      enumerable: true,
      get() { invoked = true; throw new Error("filter getter"); }
    });
    assert.throws(() => withTenantScope(filter, context), TypeError);
    assert.equal(invoked, false);
  });
});

test("tenant-scoped query rejects Proxy-backed and revoked filters without invoking traps", () => {
  inTenant((context) => {
    let invoked = false;
    const hostile = new Proxy({ status: "active" }, {
      getPrototypeOf() { invoked = true; throw new Error("prototype trap"); },
      ownKeys() { invoked = true; throw new Error("keys trap"); },
      getOwnPropertyDescriptor() { invoked = true; throw new Error("descriptor trap"); }
    });
    const revoked = Proxy.revocable({ status: "active" }, {});
    revoked.revoke();
    assert.throws(() => withTenantScope(hostile, context), TypeError);
    assert.throws(() => withTenantScope(revoked.proxy, context), TypeError);
    assert.equal(invoked, false);
  });
});

test("tenant-scoped query rejects symbol, hidden and custom-prototype filter fields", () => {
  inTenant((context) => {
    const symbolField = { status: "active", [Symbol("hidden")]: true };
    const hiddenField = { status: "active" };
    Object.defineProperty(hiddenField, "secret", { value: true, enumerable: false });
    const customPrototype = Object.assign(Object.create({ tenantId: "tenant-b" }), { status: "active" });
    for (const filter of [symbolField, hiddenField, customPrototype, null, []]) {
      assert.throws(() => withTenantScope(filter, context), TypeError);
    }
  });
});
