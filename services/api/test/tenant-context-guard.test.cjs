const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantContextGuard } = require("../dist/tenancy/tenant-context.guard");
const { BadRequestException, ForbiddenException, UnauthorizedException } = require("@nestjs/common");

function executionContext(request) {
  return {
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
    switchToHttp: () => ({ getRequest: () => request })
  };
}

function guard() {
  return new TenantContextGuard({ getAllAndOverride: () => false });
}

test("tenant guard requires an authenticated tenant principal", () => {
  assert.throws(
    () => guard().canActivate(executionContext({ headers: {} })),
    UnauthorizedException
  );
});

test("tenant guard accepts a single membership without a selector", () => {
  const request = {
    headers: {},
    user: { subjectId: "user-1", tenantIds: ["university-a"] }
  };
  assert.equal(guard().canActivate(executionContext(request)), true);
  assert.equal(request.ulmsTenantId, "university-a");
});

test("tenant guard requires an explicit selector for multiple memberships", () => {
  const request = {
    headers: {},
    user: { subjectId: "user-1", tenantIds: ["university-a", "university-b"] }
  };
  assert.throws(() => guard().canActivate(executionContext(request)), BadRequestException);
});

test("tenant guard only accepts a selected tenant in trusted memberships", () => {
  const request = {
    headers: { "x-tenant-id": "university-b" },
    user: { subjectId: "user-1", tenantIds: ["university-a"] }
  };
  assert.throws(() => guard().canActivate(executionContext(request)), ForbiddenException);
});

test("tenant guard rejects duplicate tenant selectors and invalid active memberships", () => {
  const duplicate = {
    headers: { "x-tenant-id": ["university-a", "university-b"] },
    user: { subjectId: "user-1", tenantIds: ["university-a", "university-b"] }
  };
  assert.throws(() => guard().canActivate(executionContext(duplicate)), BadRequestException);

  const invalidActive = {
    headers: {},
    user: { subjectId: "user-1", tenantIds: ["university-a"], activeTenantId: "university-b" }
  };
  assert.throws(() => guard().canActivate(executionContext(invalidActive)), ForbiddenException);
});

test("tenant guard rejects duplicate, sparse, decorated and oversized membership lists", () => {
  const duplicate = ["university-a", "university-a"];
  const sparse = [];
  sparse.length = 1;
  const decorated = ["university-a"];
  decorated.extra = "university-b";
  const oversized = Array.from({ length: 101 }, (_, index) => "tenant-" + index);

  for (const tenantIds of [duplicate, sparse, decorated, oversized]) {
    assert.throws(() => guard().canActivate(executionContext({
      headers: {},
      user: { subjectId: "user-1", tenantIds }
    })), UnauthorizedException);
  }
});

test("tenant guard rejects malformed subject and active-tenant claims", () => {
  for (const user of [
    { subjectId: "s".repeat(129), tenantIds: ["university-a"] },
    { subjectId: " user-1 ", tenantIds: ["university-a"] }
  ]) {
    assert.throws(() => guard().canActivate(executionContext({ headers: {}, user })), UnauthorizedException);
  }
  for (const user of [
    { subjectId: "user-1", tenantIds: ["university-a"], activeTenantId: "" },
    { subjectId: "user-1", tenantIds: ["university-a"], activeTenantId: "a".repeat(129) }
  ]) {
    assert.throws(() => guard().canActivate(executionContext({ headers: {}, user })), ForbiddenException);
  }
});

test("tenant guard rejects accessor-backed principal claims without invoking getters", () => {
  let invoked = false;
  const user = { tenantIds: ["university-a"] };
  Object.defineProperty(user, "subjectId", {
    enumerable: true,
    get() { invoked = true; return "user-1"; }
  });
  assert.throws(() => guard().canActivate(executionContext({ headers: {}, user })), UnauthorizedException);
  assert.equal(invoked, false);

  const activeTenant = { subjectId: "user-1", tenantIds: ["university-a"] };
  Object.defineProperty(activeTenant, "activeTenantId", {
    enumerable: true,
    get() { invoked = true; return "university-a"; }
  });
  assert.throws(() => guard().canActivate(executionContext({ headers: {}, user: activeTenant })), UnauthorizedException);
  assert.equal(invoked, false);
});

test("tenant guard rejects hostile and revoked Proxy principals before reading claims", () => {
  const hostile = new Proxy({ subjectId: "user-1", tenantIds: ["university-a"] }, {
    getPrototypeOf() { throw new Error("prototype trap"); },
    get() { throw new Error("get trap"); },
    getOwnPropertyDescriptor() { throw new Error("descriptor trap"); }
  });
  const revoked = Proxy.revocable({ subjectId: "user-1", tenantIds: ["university-a"] }, {});
  revoked.revoke();
  for (const user of [hostile, revoked.proxy]) {
    assert.throws(() => guard().canActivate(executionContext({ headers: {}, user })), UnauthorizedException);
  }
});

test("tenant guard rejects hostile and revoked Proxy membership arrays before array inspection", () => {
  const hostile = new Proxy(["university-a"], {
    getPrototypeOf() { throw new Error("prototype trap"); },
    ownKeys() { throw new Error("keys trap"); },
    get() { throw new Error("get trap"); }
  });
  const revoked = Proxy.revocable(["university-a"], {});
  revoked.revoke();
  for (const tenantIds of [hostile, revoked.proxy]) {
    assert.throws(() => guard().canActivate(executionContext({
      headers: {}, user: { subjectId: "user-1", tenantIds }
    })), UnauthorizedException);
  }
});
