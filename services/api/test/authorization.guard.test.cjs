const test = require("node:test");
const assert = require("node:assert/strict");
const { AuthorizationGuard } = require("../dist/authorization/authorization.guard");
const { ForbiddenException, UnauthorizedException } = require("@nestjs/common");

function contextFor(request) {
  return {
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
    switchToHttp: () => ({ getRequest: () => request })
  };
}

function guardFor(requirements) {
  return new AuthorizationGuard({ getAllAndOverride: () => requirements });
}

const requirements = { permissions: ["academic.course.read"], anyRoles: ["lecturer"] };

test("route RBAC requires an authenticated principal", () => {
  assert.throws(
    () => guardFor(requirements).canActivate(contextFor({ ulmsTenantId: "university-a" })),
    UnauthorizedException
  );
});

test("route RBAC requires a selected tenant belonging to the principal", () => {
  const principal = {
    subjectId: "staff-1",
    tenantIds: ["university-a"],
    permissions: ["academic.course.read"],
    roles: ["lecturer"]
  };

  for (const tenantId of [undefined, "", "university-b", "t".repeat(129), " university-a", "university-a "]) {
    assert.throws(
      () => guardFor(requirements).canActivate(contextFor({ user: principal, ulmsTenantId: tenantId })),
      ForbiddenException
    );
  }
});

test("route RBAC checks tenant membership before accepting route entitlements", () => {
  const request = {
    ulmsTenantId: "university-a",
    user: {
      subjectId: "staff-1",
      tenantIds: ["university-a"],
      permissions: ["academic.course.read"],
      roles: ["lecturer"]
    }
  };
  assert.equal(guardFor(requirements).canActivate(contextFor(request)), true);

  request.user.tenantIds = ["university-b"];
  assert.throws(() => guardFor(requirements).canActivate(contextFor(request)), ForbiddenException);
});

test("route RBAC denies malformed entitlement collections instead of coercing or substring-matching", () => {
  const base = { subjectId: "staff-1", tenantIds: ["university-a"] };
  const sparsePermissions = [];
  sparsePermissions[1] = "academic.course.read";
  let accessorInvoked = false;
  const accessorRoles = ["lecturer"];
  Object.defineProperty(accessorRoles, "0", {
    enumerable: true,
    configurable: true,
    get() {
      accessorInvoked = true;
      return "lecturer";
    }
  });
  const malformedPrincipals = [
    { ...base, permissions: "academic.course.read", roles: ["lecturer"] },
    { ...base, permissions: ["academic.course.read"], roles: "lecturer" },
    { ...base, permissions: ["academic.course.read", ""], roles: ["lecturer"] },
    { ...base, permissions: ["academic.course.read"], roles: ["lecturer", "l".repeat(129)] },
    { ...base, tenantIds: "university-a", permissions: ["academic.course.read"], roles: ["lecturer"] },
    { ...base, permissions: sparsePermissions, roles: ["lecturer"] },
    { ...base, permissions: ["academic.course.read"], roles: accessorRoles }
  ];

  for (const user of malformedPrincipals) {
    assert.throws(
      () => guardFor(requirements).canActivate(contextFor({ ulmsTenantId: "university-a", user })),
      ForbiddenException
    );
  }
  assert.equal(accessorInvoked, false, "authorization must inspect data descriptors without invoking getters");
});

test("route RBAC denies missing permissions and roles in an authorized tenant", () => {
  const base = { subjectId: "staff-1", tenantIds: ["university-a"] };
  assert.throws(
    () => guardFor(requirements).canActivate(contextFor({
      ulmsTenantId: "university-a",
      user: { ...base, permissions: [], roles: ["lecturer"] }
    })),
    ForbiddenException
  );
  assert.throws(
    () => guardFor(requirements).canActivate(contextFor({
      ulmsTenantId: "university-a",
      user: { ...base, permissions: ["academic.course.read"], roles: ["student"] }
    })),
    ForbiddenException
  );
});

test("routes without RBAC metadata remain governed by authentication and tenant guards", () => {
  assert.equal(guardFor(undefined).canActivate(contextFor({})), true);
});


test("route RBAC rejects custom-prototype tenant and entitlement arrays", () => {
  const customArray = (values) => {
    const result = [...values];
    Object.setPrototypeOf(result, Object.create(Array.prototype));
    return result;
  };
  const base = {
    subjectId: "staff-1",
    tenantIds: ["university-a"],
    permissions: ["academic.course.read"],
    roles: ["lecturer"]
  };
  const malformedPrincipals = [
    { ...base, tenantIds: customArray(["university-a"]) },
    { ...base, permissions: customArray(["academic.course.read"]) },
    { ...base, roles: customArray(["lecturer"]) }
  ];

  for (const user of malformedPrincipals) {
    assert.throws(
      () => guardFor(requirements).canActivate(contextFor({ ulmsTenantId: "university-a", user })),
      ForbiddenException
    );
  }
});


test("route RBAC rejects Proxy-backed and revoked entitlement arrays before array inspection", () => {
  const base = {
    subjectId: "staff-1", tenantIds: ["university-a"],
    permissions: ["academic.course.read"], roles: ["lecturer"]
  };
  const hostile = new Proxy(["university-a"], {
    getPrototypeOf() { throw new Error("prototype trap"); },
    ownKeys() { throw new Error("keys trap"); },
    get() { throw new Error("get trap"); }
  });
  const revoked = Proxy.revocable(["academic.course.read"], {});
  revoked.revoke();
  assert.throws(() => guardFor(requirements).canActivate(contextFor({
    ulmsTenantId: "university-a", user: { ...base, tenantIds: hostile }
  })), ForbiddenException);
  assert.throws(() => guardFor(requirements).canActivate(contextFor({
    ulmsTenantId: "university-a", user: { ...base, permissions: revoked.proxy }
  })), ForbiddenException);
});

test("route RBAC rejects revoked tenant membership arrays without leaking native errors", () => {
  const revoked = Proxy.revocable(["university-a"], {});
  revoked.revoke();
  assert.throws(() => guardFor(requirements).canActivate(contextFor({
    ulmsTenantId: "university-a",
    user: {
      subjectId: "staff-1", tenantIds: revoked.proxy,
      permissions: ["academic.course.read"], roles: ["lecturer"]
    }
  })), ForbiddenException);
});
