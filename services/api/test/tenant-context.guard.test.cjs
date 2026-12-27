const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantContextGuard } = require("../dist/tenancy/tenant-context.guard");
const { UnauthorizedException, ForbiddenException, BadRequestException } = require("@nestjs/common");

const reflector = { getAllAndOverride: () => false };
const contextFor = (request) => ({
  getHandler: () => function handler() {},
  getClass: () => class Controller {},
  switchToHttp: () => ({ getRequest: () => request })
});
const guard = () => new TenantContextGuard(reflector);

test("tenant guard rejects missing or empty authenticated memberships", () => {
  assert.throws(() => guard().canActivate(contextFor({ headers: {} })), UnauthorizedException);
  assert.throws(
    () => guard().canActivate(contextFor({ headers: {}, user: { subjectId: "user-1", tenantIds: [] } })),
    UnauthorizedException
  );
});

test("tenant guard rejects duplicate and unauthorized tenant selectors", () => {
  const principal = { subjectId: "user-1", tenantIds: ["university-a"] };
  assert.throws(
    () => guard().canActivate(contextFor({ headers: { "x-tenant-id": ["university-a", "university-b"] }, user: principal })),
    BadRequestException
  );
  assert.throws(
    () => guard().canActivate(contextFor({ headers: { "x-tenant-id": "university-b" }, user: principal })),
    ForbiddenException
  );
});

test("tenant guard requires an explicit selection for multi-tenant identities", () => {
  const request = {
    headers: {},
    user: { subjectId: "user-1", tenantIds: ["university-a", "university-b"] }
  };
  assert.throws(() => guard().canActivate(contextFor(request)), BadRequestException);
});

test("tenant guard binds a validated active or requested tenant", () => {
  const activeRequest = {
    headers: {},
    user: { subjectId: "user-1", tenantIds: ["university-a"], activeTenantId: "university-a" }
  };
  assert.equal(guard().canActivate(contextFor(activeRequest)), true);
  assert.equal(activeRequest.ulmsTenantId, "university-a");

  const selectedRequest = {
    headers: { "x-tenant-id": "university-b" },
    user: { subjectId: "user-1", tenantIds: ["university-a", "university-b"] }
  };
  assert.equal(guard().canActivate(contextFor(selectedRequest)), true);
  assert.equal(selectedRequest.ulmsTenantId, "university-b");
});

test("tenant guard rejects an invalid active tenant claim", () => {
  const request = {
    headers: {},
    user: { subjectId: "user-1", tenantIds: ["university-a"], activeTenantId: "university-b" }
  };
  assert.throws(() => guard().canActivate(contextFor(request)), ForbiddenException);
});


test("tenant guard rejects empty, padded, oversized and non-string tenant selectors", () => {
  const principal = { subjectId: "user-1", tenantIds: ["university-a"], activeTenantId: "university-a" };
  for (const value of ["", " university-a", "university-a ", "x".repeat(129), 42]) {
    assert.throws(
      () => guard().canActivate(contextFor({ headers: { "x-tenant-id": value }, user: principal })),
      BadRequestException
    );
  }
});


test("tenant guard rejects proxy-backed header maps without invoking traps", () => {
  let invoked = false;
  const headers = new Proxy({ "x-tenant-id": "university-a" }, {
    get() { invoked = true; throw new Error("header get trap"); },
    getOwnPropertyDescriptor() { invoked = true; throw new Error("header descriptor trap"); }
  });
  const principal = { subjectId: "user-1", tenantIds: ["university-a"], activeTenantId: "university-a" };
  assert.throws(() => guard().canActivate(contextFor({ headers, user: principal })), BadRequestException);
  assert.equal(invoked, false);
});

test("tenant guard rejects accessor-backed tenant selector headers without invoking getters", () => {
  let invoked = false;
  const headers = {};
  Object.defineProperty(headers, "x-tenant-id", {
    enumerable: true,
    get() { invoked = true; throw new Error("tenant header getter"); }
  });
  const principal = { subjectId: "user-1", tenantIds: ["university-a"], activeTenantId: "university-a" };
  assert.throws(() => guard().canActivate(contextFor({ headers, user: principal })), UnauthorizedException);
  assert.equal(invoked, false);
});
