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

test("tenant guard rejects duplicate, sparse and extended membership arrays", () => {
  const duplicate = { subjectId: "user-1", tenantIds: ["university-a", "university-a"] };
  assert.throws(() => guard().canActivate(contextFor({ headers: {}, user: duplicate })), UnauthorizedException);

  const sparseMemberships = new Array(2);
  sparseMemberships[1] = "university-a";
  const sparse = { subjectId: "user-1", tenantIds: sparseMemberships };
  assert.throws(() => guard().canActivate(contextFor({ headers: {}, user: sparse })), UnauthorizedException);

  const extendedMemberships = ["university-a"];
  extendedMemberships.extra = "university-b";
  const extended = { subjectId: "user-1", tenantIds: extendedMemberships };
  assert.throws(() => guard().canActivate(contextFor({ headers: {}, user: extended })), UnauthorizedException);
});

test("tenant guard rejects proxy-backed principals and memberships without invoking traps", () => {
  let invoked = false;
  const principal = new Proxy({ subjectId: "user-1", tenantIds: ["university-a"] }, {
    get() { invoked = true; throw new Error("principal getter trap"); },
    getOwnPropertyDescriptor() { invoked = true; throw new Error("principal descriptor trap"); }
  });
  assert.throws(() => guard().canActivate(contextFor({ headers: {}, user: principal })), UnauthorizedException);

  const memberships = new Proxy(["university-a"], {
    get() { invoked = true; throw new Error("membership getter trap"); },
    ownKeys() { invoked = true; throw new Error("membership keys trap"); }
  });
  assert.throws(() => guard().canActivate(contextFor({
    headers: {}, user: { subjectId: "user-1", tenantIds: memberships }
  })), UnauthorizedException);
  assert.equal(invoked, false);
});
