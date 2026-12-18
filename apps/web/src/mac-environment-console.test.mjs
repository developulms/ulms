import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./MacEnvironmentConsole.tsx", import.meta.url), "utf8");

test("MAC environment console fails closed without an administrator session", () => {
  assert.match(source, /if \(!accessToken \|\| !platformAdminVerified\)/);\n  assert.match(source, /platformAdminVerified = false/);\n  assert.match(source, /A signed-in user session alone is insufficient/);\n  assert.match(source, /Access is denied by default/);
  assert.match(source, /server-verified platform-administrator authorization decision/);
  assert.match(source, /Environment configuration is privileged platform control/);
});

test("environment inventory and Vercel synchronization remain explicitly API-pending", () => {
  assert.match(source, /CONTROL PLANE API PENDING/);
  assert.match(source, /SYNC API PENDING/);
  assert.match(source, /does not read, save, expose or synchronize environment values/);
  assert.match(source, /No synchronization is claimed by this screen/);
});

test("the browser UI never collects or renders secret values", () => {
  assert.doesNotMatch(source, /<input\b/i);
  assert.doesNotMatch(source, /type=["']password["']/i);
  assert.doesNotMatch(source, /localStorage|sessionStorage/);
  assert.match(source, /Never expose secret values in the browser/);
  assert.match(source, /Secret values remain in the approved secret manager/);
});

test("the documented workflow requires independent approval and post-sync verification", () => {
  assert.match(source, /independent approval/);
  assert.match(source, /recent MFA/);
  assert.match(source, /Verify deployment and audit/);
  assert.match(source, /controlled rollback/);
});
