const test = require("node:test");
const assert = require("node:assert/strict");
const { UnauthorizedException } = require("@nestjs/common");
const { AuthenticationSessionService } = require("../dist/authentication/authentication-session.service");

test("logout rejects a principal without a token identifier or expiry", async () => {
  const service = new AuthenticationSessionService({ revoke: async () => true });
  await assert.rejects(
    service.logout({ subjectId: "user-1", tenantIds: ["university-a"] }),
    UnauthorizedException
  );
});

test("logout rejects an unsafe token expiry before writing revocation", async () => {
  let calls = 0;
  const service = new AuthenticationSessionService({ revoke: async () => { calls += 1; return true; } });
  await assert.rejects(
    service.logout({ subjectId: "user-1", tenantIds: ["university-a"], tokenId: "token-1", tokenExpiresAt: 1.5 }),
    UnauthorizedException
  );
  assert.equal(calls, 0);
});

test("logout submits a subject-bound revocation for the current access token", async () => {
  let input;
  const service = new AuthenticationSessionService({
    revoke: async (value) => { input = value; return true; }
  });
  const result = await service.logout({
    subjectId: "user-1",
    tenantIds: ["university-a"],
    tokenId: "token-1",
    tokenExpiresAt: Math.floor(Date.now() / 1000) + 300
  });
  assert.deepEqual(result, { loggedOut: true });
  assert.equal(input.tokenId, "token-1");
  assert.equal(input.subjectId, "user-1");
  assert.equal(input.actorId, "user-1");
  assert.equal(input.reason, "User logout");
  assert.ok(input.correlationId);
  assert.ok(input.expiresAt instanceof Date);
});
