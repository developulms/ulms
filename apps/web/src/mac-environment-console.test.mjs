import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./MacEnvironmentConsole.tsx", import.meta.url), "utf8");

test("MAC environment console fails closed without an administrator session", () => {
  assert.match(source, /if \(!accessToken \|\| !platformAdminVerified\)/);
  assert.match(source, /platformAdminVerified = false/);
  assert.match(source, /A signed-in user session alone is insufficient/);
  assert.match(source, /access is denied by default/i);
  assert.match(source, /authorization was not verified/i);
  assert.match(source, /active hosting permission and recent multi-factor authentication/i);
  assert.match(source, /server-verified platform-administrator authorization decision/);
  assert.match(source, /Environment configuration is privileged platform control/);
});

test("environment inventory and Vercel synchronization remain explicitly API-pending", () => {
  assert.match(source, /PROVIDER REGISTRY AVAILABLE · ENVIRONMENT SYNC PENDING/);
  assert.match(source, /ENVIRONMENT API PENDING/);
  assert.match(source, /SYNC API PENDING/);
  assert.match(source, /does not read, save, expose or synchronize environment values/);
  assert.match(source, /provider registration does not mean an account is connected or a deployment can be executed/);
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


test("MAC environment route uses the server-verified hosting authorization gate", async () => {
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  assert.match(app, /view!=="hosting"&&view!=="macEnvironment"/);
  assert.match(app, /view==="macEnvironment"\?<MacEnvironmentConsole[^>]*platformAdminVerified=\{platformHostingAccess\}/);
  assert.match(app, /view==="hosting"\?<MacEnvironmentConsole[^>]*platformAdminVerified=\{platformHostingAccess\}/);
  assert.match(app, /request<{authorized:boolean}>\("\/platform\/mac\/access\/hosting"/);
});
