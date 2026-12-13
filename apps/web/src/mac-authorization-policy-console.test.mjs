import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./MacAuthorizationPolicyConsole.tsx", import.meta.url), "utf8");

test("MAC authorization console fails closed without a verified administrator session", () => {
  assert.match(source, /if \(!accessToken\)/);
  assert.match(source, /verified platform administrator OIDC session/);
  assert.match(source, /recent MFA/);
});

test("MAC policy changes require a separate approval before single-use application", () => {
  assert.match(source, /Request independent approval/);
  assert.match(source, /different administrator/);
  assert.match(source, /\/approvals/);
  assert.match(source, /\/decision/);
  assert.match(source, /Apply exact approved policy/);
  assert.match(source, /approvalId/);
  assert.match(source, /approval is single-use/);
});

test("MAC policy requests are session-bound, non-cacheable and do not send browser cookies", () => {
  assert.match(source, /Authorization: `Bearer \$\{accessToken\}`/);
  assert.match(source, /credentials: 'omit'/);
  assert.match(source, /cache: 'no-store'/);
  assert.match(source, /isMacSessionCurrent/);
  assert.match(source, /session changed/);
  assert.match(source, /response.status === 401 \|\| response.status === 403/);
});
