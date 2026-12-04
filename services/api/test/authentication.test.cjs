const test = require("node:test");
const assert = require("node:assert/strict");
const { AuthenticationGuard } = require("../dist/authentication/authentication.guard");
const { UnauthorizedException } = require("@nestjs/common");

function contextFor(request) {
  return {
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
    switchToHttp: () => ({ getRequest: () => request })
  };
}

const reflector = { getAllAndOverride: () => false };

function guardFor(resolve) {
  return new AuthenticationGuard(reflector, { resolve });
}

test("authentication guard rejects requests without bearer credentials", async () => {
  await assert.rejects(
    guardFor(async () => null).canActivate(contextFor({ headers: {} })),
    UnauthorizedException
  );
});

test("authentication guard rejects unresolved credentials", async () => {
  await assert.rejects(
    guardFor(async () => null).canActivate(contextFor({ headers: { authorization: "Bearer opaque-token" } })),
    UnauthorizedException
  );
});

test("authentication guard attaches an immutable validated snapshot of the trusted principal", async () => {
  const principal = {
    subjectId: "user-1",
    tenantIds: ["university-a"],
    permissions: ["academic.course.read"],
    attributes: { department: "science", active: true }
  };
  const request = { headers: { authorization: "Bearer signed-token" } };
  const guard = guardFor(async (credential) => credential === "signed-token" ? principal : null);

  assert.equal(await guard.canActivate(contextFor(request)), true);
  assert.notEqual(request.user, principal);
  assert.deepEqual(request.user.tenantIds, ["university-a"]);
  assert.deepEqual(request.user.permissions, ["academic.course.read"]);
  assert.equal(Object.isFrozen(request.user), true);
  assert.equal(Object.isFrozen(request.user.tenantIds), true);
  assert.equal(Object.isFrozen(request.user.permissions), true);
  assert.equal(Object.isFrozen(request.user.attributes), true);
  assert.throws(() => request.user.tenantIds.push("university-b"), TypeError);
  assert.equal(Reflect.set(request.user.attributes, "department", "finance"), false);
  assert.equal(request.user.attributes.department, "science");
});

test("authentication guard rejects active tenant outside authenticated membership", async () => {
  const request = { headers: { authorization: "Bearer signed-token" } };
  await assert.rejects(
    guardFor(async () => ({
      subjectId: "user-1",
      tenantIds: ["university-a"],
      activeTenantId: "university-b"
    })).canActivate(contextFor(request)),
    UnauthorizedException
  );
  assert.equal(request.user, undefined);
});

test("authentication guard rejects duplicate or malformed tenant memberships", async () => {
  for (const tenantIds of [
    ["university-a", "university-a"],
    [" university-a"],
    [],
    ["university-a", 7]
  ]) {
    await assert.rejects(
      guardFor(async () => ({ subjectId: "user-1", tenantIds })).canActivate(
        contextFor({ headers: { authorization: "Bearer signed-token" } })
      ),
      UnauthorizedException
    );
  }
});

test("authentication guard rejects duplicate and malformed entitlements", async () => {
  for (const principal of [
    { subjectId: "user-1", tenantIds: ["university-a"], roles: ["admin", "admin"] },
    { subjectId: "user-1", tenantIds: ["university-a"], permissions: ["read", ""] },
    { subjectId: "user-1", tenantIds: ["university-a"], mfaVerified: "true" }
  ]) {
    await assert.rejects(
      guardFor(async () => principal).canActivate(
        contextFor({ headers: { authorization: "Bearer signed-token" } })
      ),
      UnauthorizedException
    );
  }
});

test("authentication guard rejects non-scalar and oversized principal attributes", async () => {
  for (const attributes of [
    { department: { name: "science" } },
    { score: Number.POSITIVE_INFINITY },
    Object.fromEntries(Array.from({ length: 101 }, (_, index) => ["field-" + index, "value"]))
  ]) {
    await assert.rejects(
      guardFor(async () => ({ subjectId: "user-1", tenantIds: ["university-a"], attributes })).canActivate(
        contextFor({ headers: { authorization: "Bearer signed-token" } })
      ),
      UnauthorizedException
    );
  }
});

test("authentication guard rejects duplicate authorization headers", async () => {
  await assert.rejects(
    guardFor(async () => null).canActivate(
      contextFor({ headers: { authorization: ["Bearer a", "Bearer b"] } })
    ),
    /Authorization header must be supplied at most once/
  );
});

test("authentication guard rejects accessor-backed principal fields without invoking them", async () => {
  let invoked = false;
  const principal = { tenantIds: ["university-a"] };
  Object.defineProperty(principal, "subjectId", {
    enumerable: true,
    get() { invoked = true; return "user-1"; }
  });
  await assert.rejects(
    guardFor(async () => principal).canActivate(
      contextFor({ headers: { authorization: "Bearer signed-token" } })
    ),
    UnauthorizedException
  );
  assert.equal(invoked, false);
});

test("authentication guard rejects accessor-backed attributes and sparse or decorated entitlement arrays", async () => {
  let invoked = false;
  const attributes = {};
  Object.defineProperty(attributes, "department", {
    enumerable: true,
    get() { invoked = true; return "science"; }
  });
  const sparse = [];
  sparse.length = 1;
  const decorated = ["university-a"];
  decorated.extra = "university-b";
  let arrayGetterInvoked = false;
  const accessorIndex = ["university-a"];
  Object.defineProperty(accessorIndex, "0", {
    configurable: true,
    enumerable: true,
    get() { arrayGetterInvoked = true; return "university-a"; }
  });
  const symbolBearing = ["university-a"];
  symbolBearing[Symbol("extra")] = "university-b";

  for (const principal of [
    { subjectId: "user-1", tenantIds: ["university-a"], attributes },
    { subjectId: "user-1", tenantIds: sparse },
    { subjectId: "user-1", tenantIds: decorated },
    { subjectId: "user-1", tenantIds: accessorIndex },
    { subjectId: "user-1", tenantIds: symbolBearing }
  ]) {
    await assert.rejects(
      guardFor(async () => principal).canActivate(
        contextFor({ headers: { authorization: "Bearer signed-token" } })
      ),
      UnauthorizedException
    );
  }
  assert.equal(invoked, false);
  assert.equal(arrayGetterInvoked, false);
});

test("authentication guard rejects custom-prototype and non-enumerable entitlement arrays", async () => {
  const customPrototype = ["university-a"];
  Object.setPrototypeOf(customPrototype, Object.create(Array.prototype));
  const hiddenIndex = ["university-a"];
  Object.defineProperty(hiddenIndex, "0", {
    configurable: true,
    enumerable: false,
    value: "university-a",
    writable: true
  });

  for (const tenantIds of [customPrototype, hiddenIndex]) {
    await assert.rejects(
      guardFor(async () => ({ subjectId: "user-1", tenantIds })).canActivate(
        contextFor({ headers: { authorization: "Bearer signed-token" } })
      ),
      UnauthorizedException
    );
  }
});
