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

test("tenant context rejects malformed, duplicate and oversized principal entitlements", () => {
  const service = new TenantContextService();
  const invalidPrincipals = [
    { subjectId: "user-1", tenantIds: ["tenant-a", "tenant-a"] },
    { subjectId: "user-1", tenantIds: ["tenant-a"], roles: ["lecturer", "lecturer"] },
    { subjectId: "user-1", tenantIds: ["tenant-a"], permissions: ["course.read", ""] },
    { subjectId: "user-1", tenantIds: ["tenant-a"], activeTenantId: "tenant-b" },
    { subjectId: "user-1", tenantIds: ["tenant-a"], mfaVerified: "true" },
    { subjectId: "user-1", tenantIds: ["tenant-a"], attributes: { department: { name: "science" } } },
    { subjectId: "user-1", tenantIds: ["tenant-a"], attributes: { score: Number.POSITIVE_INFINITY } },
    { subjectId: "user-1", tenantIds: ["tenant-a"], attributes: Object.fromEntries(Array.from({ length: 101 }, (_, index) => ["field-" + index, "value"])) },
    { subjectId: "user-1", tenantIds: ["tenant-a"], roles: Array.from({ length: 501 }, (_, index) => "role-" + index) }
  ];

  for (const principal of invalidPrincipals) {
    assert.throws(() => service.run({
      tenantId: "tenant-a",
      subjectId: "user-1",
      principal
    }, () => undefined));
  }
});

test("tenant context copies only bounded scalar attributes into a safe immutable record", () => {
  const service = new TenantContextService();
  const attributes = Object.create(null);
  attributes.department = "science";
  attributes.enabled = true;
  attributes.score = 3;

  service.run({
    tenantId: "tenant-a",
    subjectId: "user-1",
    principal: { subjectId: "user-1", tenantIds: ["tenant-a"], attributes }
  }, () => {
    const snapshot = service.require().principal.attributes;
    assert.equal(Object.getPrototypeOf(snapshot), null);
    assert.equal(Object.isFrozen(snapshot), true);
    assert.deepEqual({ ...snapshot }, { department: "science", enabled: true, score: 3 });
  });
});

test("tenant context rejects prototype-sensitive and oversized principal attributes", () => {
  const service = new TenantContextService();
  const unsafe = Object.create(null);
  unsafe["__proto__"] = "polluted";
  const oversized = { description: "x".repeat(1025) };

  for (const attributes of [unsafe, oversized]) {
    assert.throws(() => service.run({
      tenantId: "tenant-a",
      subjectId: "user-1",
      principal: { subjectId: "user-1", tenantIds: ["tenant-a"], attributes }
    }, () => undefined));
  }
});

test("tenant context rejects accessor-backed principal claims without invoking getters", () => {
  const service = new TenantContextService();
  let invoked = false;
  const principal = { tenantIds: ["tenant-a"] };
  Object.defineProperty(principal, "subjectId", {
    enumerable: true,
    get() { invoked = true; return "user-1"; }
  });
  assert.throws(() => service.run({
    tenantId: "tenant-a",
    subjectId: "user-1",
    principal
  }, () => undefined));
  assert.equal(invoked, false);
});

test("tenant context rejects accessor attributes, sparse lists and decorated lists", () => {
  const service = new TenantContextService();
  let invoked = false;
  const attributes = {};
  Object.defineProperty(attributes, "department", {
    enumerable: true,
    get() { invoked = true; return "science"; }
  });
  const sparse = [];
  sparse.length = 1;
  const decorated = ["tenant-a"];
  decorated.extra = "tenant-b";

  for (const principal of [
    { subjectId: "user-1", tenantIds: ["tenant-a"], attributes },
    { subjectId: "user-1", tenantIds: sparse },
    { subjectId: "user-1", tenantIds: decorated }
  ]) {
    assert.throws(() => service.run({
      tenantId: "tenant-a",
      subjectId: "user-1",
      principal
    }, () => undefined));
  }
  assert.equal(invoked, false);
});

test("tenant context rejects accessor-backed context envelope without invoking getters", () => {
  const service = new TenantContextService();
  let invoked = false;
  const context = { subjectId: "user-1" };
  Object.defineProperty(context, "tenantId", {
    enumerable: true,
    get() { invoked = true; return "tenant-a"; }
  });
  assert.throws(() => service.run(context, () => undefined));
  assert.equal(invoked, false);
});

test("tenant context rejects custom-prototype and non-enumerable entitlement arrays", () => {
  const service = new TenantContextService();
  const customPrototype = ["tenant-a"];
  Object.setPrototypeOf(customPrototype, Object.create(Array.prototype));
  const hiddenIndex = ["tenant-a"];
  Object.defineProperty(hiddenIndex, "0", {
    configurable: true,
    enumerable: false,
    value: "tenant-a",
    writable: true
  });
  let getterInvoked = false;
  const accessorIndex = ["tenant-a"];
  Object.defineProperty(accessorIndex, "0", {
    configurable: true,
    enumerable: true,
    get() { getterInvoked = true; return "tenant-a"; }
  });
  const symbolBearing = ["tenant-a"];
  symbolBearing[Symbol("extra")] = "tenant-b";

  for (const tenantIds of [customPrototype, hiddenIndex, accessorIndex, symbolBearing]) {
    assert.throws(() => service.run({
      tenantId: "tenant-a",
      subjectId: "user-1",
      principal: { subjectId: "user-1", tenantIds }
    }, () => undefined));
  }
  assert.equal(getterInvoked, false);
});

test("tenant context deep-freezes verified authentication context without retaining mutable claim arrays", () => {
  const service = new TenantContextService();
  const source = {
    acr: "urn:ulms:aal2",
    amr: ["pwd", "mfa"],
    authTime: 1765432100
  };
  let snapshot;
  service.run({
    tenantId: "tenant-a",
    subjectId: "user-1",
    principal: {
      subjectId: "user-1",
      tenantIds: ["tenant-a"],
      authenticationContext: source
    }
  }, () => {
    snapshot = service.require().principal.authenticationContext;
    assert.equal(Object.isFrozen(snapshot), true);
    assert.equal(Object.isFrozen(snapshot.amr), true);
    assert.deepEqual(snapshot, source);
  });
  source.amr.push("untrusted-mutation");
  assert.deepEqual(snapshot.amr, ["pwd", "mfa"]);
});

test("tenant context rejects malformed or accessor-backed verified authentication context", () => {
  const service = new TenantContextService();
  let invoked = false;
  const unsafe = {};
  Object.defineProperty(unsafe, "acr", {
    enumerable: true,
    get() { invoked = true; return "urn:ulms:aal2"; }
  });
  for (const authenticationContext of [
    unsafe,
    { amr: ["mfa", "mfa"] },
    { authTime: -1 },
    { unknownClaim: "not-allowed" }
  ]) {
    assert.throws(() => service.run({
      tenantId: "tenant-a",
      subjectId: "user-1",
      principal: {
        subjectId: "user-1",
        tenantIds: ["tenant-a"],
        authenticationContext
      }
    }, () => undefined));
  }
  assert.equal(invoked, false);
});

test("tenant context rejects Proxy-backed and revoked Proxy envelopes and principals before reflection", () => {
  const service = new TenantContextService();
  const valid = { tenantId: "tenant-a", subjectId: "user-1",
    principal: { subjectId: "user-1", tenantIds: ["tenant-a"] } };
  const hostileEnvelope = new Proxy(valid, {
    getPrototypeOf() { throw new Error("prototype trap"); },
    ownKeys() { throw new Error("keys trap"); }
  });
  const revokedEnvelope = Proxy.revocable(valid, {});
  revokedEnvelope.revoke();
  const hostilePrincipal = new Proxy(valid.principal, {
    getPrototypeOf() { throw new Error("prototype trap"); },
    ownKeys() { throw new Error("keys trap"); }
  });
  const revokedPrincipal = Proxy.revocable(valid.principal, {});
  revokedPrincipal.revoke();
  assert.throws(() => service.run(hostileEnvelope, () => undefined));
  assert.throws(() => service.run(revokedEnvelope.proxy, () => undefined));
  for (const principal of [hostilePrincipal, revokedPrincipal.proxy]) {
    assert.throws(() => service.run({ ...valid, principal }, () => undefined));
  }
});

test("tenant context rejects Proxy-backed entitlement lists and attribute records without invoking traps", () => {
  const service = new TenantContextService();
  const hostileList = new Proxy(["tenant-a"], {
    getPrototypeOf() { throw new Error("prototype trap"); },
    ownKeys() { throw new Error("keys trap"); },
    get() { throw new Error("get trap"); }
  });
  const revokedList = Proxy.revocable(["tenant-a"], {});
  revokedList.revoke();
  const hostileAttributes = new Proxy({ department: "science" }, {
    getPrototypeOf() { throw new Error("prototype trap"); },
    ownKeys() { throw new Error("keys trap"); }
  });
  const revokedAttributes = Proxy.revocable({ department: "science" }, {});
  revokedAttributes.revoke();
  for (const tenantIds of [hostileList, revokedList.proxy]) {
    assert.throws(() => service.run({ tenantId: "tenant-a", subjectId: "user-1",
      principal: { subjectId: "user-1", tenantIds } }, () => undefined));
  }
  for (const attributes of [hostileAttributes, revokedAttributes.proxy]) {
    assert.throws(() => service.run({ tenantId: "tenant-a", subjectId: "user-1",
      principal: { subjectId: "user-1", tenantIds: ["tenant-a"], attributes } }, () => undefined));
  }
});

test("tenant context rejects Proxy-backed and revoked authentication-context records before reflection", () => {
  const service = new TenantContextService();
  let invoked = false;
  const hostile = new Proxy({ acr: "urn:ulms:aal2" }, {
    getPrototypeOf() { invoked = true; throw new Error("authentication context prototype trap"); },
    ownKeys() { invoked = true; throw new Error("authentication context keys trap"); },
    getOwnPropertyDescriptor() { invoked = true; throw new Error("authentication context descriptor trap"); }
  });
  const revoked = Proxy.revocable({ amr: ["pwd", "mfa"] }, {});
  revoked.revoke();

  for (const authenticationContext of [hostile, revoked.proxy]) {
    assert.throws(() => service.run({
      tenantId: "tenant-a",
      subjectId: "user-1",
      principal: {
        subjectId: "user-1",
        tenantIds: ["tenant-a"],
        authenticationContext
      }
    }, () => undefined));
  }
  assert.equal(invoked, false);
});
