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
  assert.equal(request.user, principal);
});

test("authentication guard rejects duplicate authorization headers", async () => {
  const guard = new AuthenticationGuard(reflector, { resolve: async () => null });
  await assert.rejects(
    guard.canActivate(contextFor({ headers: { authorization: ["Bearer a", "Bearer b"] } })),
    /Authorization header must be supplied at most once/
  );
});
