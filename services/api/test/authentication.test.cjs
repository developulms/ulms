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

test("authentication guard rejects requests without bearer credentials", async () => {
  const guard = new AuthenticationGuard(reflector, { resolve: async () => null });
  await assert.rejects(
    guard.canActivate(contextFor({ headers: {} })),
    UnauthorizedException
  );
});

test("authentication guard rejects unresolved credentials", async () => {
  const guard = new AuthenticationGuard(reflector, { resolve: async () => null });
  await assert.rejects(
    guard.canActivate(contextFor({ headers: { authorization: "Bearer opaque-token" } })),
    UnauthorizedException
  );
});

test("authentication guard attaches only the trusted resolver principal", async () => {
  const principal = {
    subjectId: "user-1",
    tenantIds: ["university-a"],
    permissions: ["academic.course.read"]
  };
  const request = { headers: { authorization: "Bearer signed-token" } };
  const guard = new AuthenticationGuard(reflector, {
    resolve: async (credential) => credential === "signed-token" ? principal : null
  });

  assert.equal(await guard.canActivate(contextFor(request)), true);
  assert.notEqual(request.user, principal);
  assert.equal(Object.isFrozen(request.user), true);
  assert.equal(Object.isFrozen(request.user.tenantIds), true);
  assert.equal(Object.isFrozen(request.user.permissions), true);
  assert.deepEqual(request.user.tenantIds, ["university-a"]);
  principal.tenantIds.push("university-b");
  principal.permissions[0] = "platform.admin";
  assert.deepEqual(request.user.tenantIds, ["university-a"]);
  assert.deepEqual(request.user.permissions, ["academic.course.read"]);
});

test("authentication guard rejects duplicate authorization headers", async () => {
  const guard = new AuthenticationGuard(reflector, { resolve: async () => null });
  await assert.rejects(
    guard.canActivate(contextFor({ headers: { authorization: ["Bearer a", "Bearer b"] } })),
    /Authorization header must be supplied at most once/
  );
});


test("authentication guard rejects malformed resolver principals without invoking getters", async () => {
  const customArray = (values) => {
    const result = [...values];
    Object.setPrototypeOf(result, Object.create(Array.prototype));
    return result;
  };
  let getterInvoked = false;
  const accessorTenantIds = ["university-a"];
  Object.defineProperty(accessorTenantIds, "0", {
    enumerable: true,
    configurable: true,
    get() {
      getterInvoked = true;
      return "university-a";
    }
  });
  const sparseTenantIds = new Array(1);
  const malformed = [
    { subjectId: "user-1", tenantIds: customArray(["university-a"]) },
    { subjectId: "user-1", tenantIds: sparseTenantIds },
    { subjectId: "user-1", tenantIds: accessorTenantIds },
    { subjectId: "user-1", tenantIds: ["university-a", "university-a"] },
    { subjectId: " user-1", tenantIds: ["university-a"] },
    { subjectId: "user-1", tenantIds: ["university-a"], roles: customArray(["lecturer"]) },
    { subjectId: "user-1", tenantIds: ["university-a"], permissions: [" academic.read"] },
    { subjectId: "user-1", tenantIds: ["university-a"], activeTenantId: "university-b" },
    { subjectId: "user-1", tenantIds: ["university-a"], mfaVerified: "true" }
  ];

  const getterPrincipal = { tenantIds: ["university-a"] };
  Object.defineProperty(getterPrincipal, "subjectId", {
    enumerable: true,
    get() {
      getterInvoked = true;
      return "user-1";
    }
  });
  malformed.push(getterPrincipal);

  for (const principal of malformed) {
    const guard = new AuthenticationGuard(reflector, { resolve: async () => principal });
    await assert.rejects(
      guard.canActivate(contextFor({ headers: { authorization: "Bearer signed-token" } })),
      UnauthorizedException
    );
  }
  assert.equal(getterInvoked, false);
});

test("authentication guard rejects oversized and decorated resolver entitlement arrays", async () => {
  const decorated = ["university-a"];
  decorated.extra = "university-b";
  const oversized = Array.from({ length: 101 }, (_, index) => "tenant-" + index);
  for (const tenantIds of [decorated, oversized]) {
    const guard = new AuthenticationGuard(reflector, {
      resolve: async () => ({ subjectId: "user-1", tenantIds })
    });
    await assert.rejects(
      guard.canActivate(contextFor({ headers: { authorization: "Bearer signed-token" } })),
      UnauthorizedException
    );
  }
});


test("authentication guard snapshots principal attributes and rejects unsafe attributes", async () => {
  const source = {
    subjectId: "user-1",
    tenantIds: ["university-a"],
    attributes: { faculty: "science", enabled: true }
  };
  const request = { headers: { authorization: "Bearer signed-token" } };
  const guard = new AuthenticationGuard(reflector, { resolve: async () => source });

  assert.equal(await guard.canActivate(contextFor(request)), true);
  assert.notEqual(request.user.attributes, source.attributes);
  assert.equal(Object.isFrozen(request.user.attributes), true);
  source.attributes.faculty = "law";
  assert.equal(request.user.attributes.faculty, "science");

  const unsafeAttributes = Object.create({ inherited: "value" });
  unsafeAttributes.faculty = "science";
  for (const attributes of [
    unsafeAttributes,
    { score: Number.POSITIVE_INFINITY },
    { description: "x".repeat(1025) },
    { nested: { role: "admin" } }
  ]) {
    const invalidGuard = new AuthenticationGuard(reflector, {
      resolve: async () => ({ subjectId: "user-1", tenantIds: ["university-a"], attributes })
    });
    await assert.rejects(
      invalidGuard.canActivate(contextFor({ headers: { authorization: "Bearer signed-token" } })),
      UnauthorizedException
    );
  }
});
