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
