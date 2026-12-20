const test = require("node:test");
const assert = require("node:assert/strict");
const { ForbiddenException } = require("@nestjs/common");
const { AuthenticationGuard } = require("../dist/authentication/authentication.guard");
const { REQUIRE_MFA } = require("../dist/authentication/require-mfa.decorator");

function contextFor(request) {
  return {
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
    switchToHttp: () => ({ getRequest: () => request })
  };
}
function guardFor(principal) {
  const reflector = { getAllAndOverride: key => key === REQUIRE_MFA };
  return new AuthenticationGuard(reflector, { resolve: async () => principal });
}
const request = () => ({ headers: { authorization: "Bearer signed-token" } });

test("MFA-protected route rejects missing or unverified provider MFA evidence", async () => {
  for (const principal of [
    { subjectId: "admin-1", tenantIds: ["tenant-a"] },
    { subjectId: "admin-1", tenantIds: ["tenant-a"], mfaVerified: false },
    { subjectId: "admin-1", tenantIds: ["tenant-a"], mfaVerified: true, authenticationContext: { amr: ["pwd"], authTime: Math.floor(Date.now()/1000) } }
  ]) {
    const req = request();
    await assert.rejects(guardFor(principal).canActivate(contextFor(req)), ForbiddenException);
    assert.equal(req.user, undefined);
  }
});

test("MFA-protected route accepts only trusted resolver principals with fresh MFA evidence", async () => {
  const req = request();
  const principal = {
    subjectId: "admin-1", tenantIds: ["tenant-a"], mfaVerified: true,
    authenticationContext: { acr: "urn:ulms:aal2", amr: ["pwd", "mfa"], authTime: Math.floor(Date.now()/1000) }
  };
  assert.equal(await guardFor(principal).canActivate(contextFor(req)), true);
  assert.equal(req.user.mfaVerified, true);
  assert.equal(Object.isFrozen(req.user), true);
});

test("privileged platform mutation and grant inspection routes declare MFA step-up", async () => {
  const { readFile } = require("node:fs/promises");
  const paths = [
    "../src/platform-admin/platform-configuration-registry.controller.ts",
    "../src/platform-admin/platform-secret-reference.controller.ts",
    "../src/platform-admin/platform-admin-grant-inventory.controller.ts"
  ];
  for (const path of paths) {
    const source = await readFile(require("node:path").join(__dirname, path), "utf8");
    assert.match(source, /import \{ RequireMfa \}/);
    assert.match(source, /@RequireMfa\(\)/);
  }
});
