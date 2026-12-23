import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./HostingDeploymentWorkspace.tsx", import.meta.url), "utf8");
const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");

test("hosting readiness uses the actual NestJS API workspace path", () => {
  assert.match(source, /root: "services\/api"/);
  assert.doesNotMatch(source, /root: "apps\/api"/);
});

test("hosting readiness never treats planning as provider execution", () => {
  assert.match(source, /credentialsConnected: false/);
  assert.match(source, /deploymentExecuted: false/);
  assert.match(source, /no live deployment/);
  assert.match(source, /does not connect provider accounts or deploy resources/);
});

test("browser deployment configuration excludes secret values", () => {
  assert.match(source, /VITE_OIDC_ISSUER/);
  assert.match(source, /secretEnvironmentVariableNames/);
  assert.match(source, /MONGODB_URI/);
  assert.doesNotMatch(source, /MONGODB_URI:\s*[^\n]*value/);
});

test("hosting workspace is routed only inside the fail-closed MAC authorization boundary", () => { assert.match(app, /import HostingDeploymentWorkspace from "\\.\\/HostingDeploymentWorkspace"/); assert.match(app, /view==="hosting"\\?<MacEnvironmentConsole[^>]*platformAdminVerified=\\{platformHostingAccess\\}>/); assert.match(app, /<HostingDeploymentWorkspace request=\\{request\\}\\\/>/); });

test("hosting workspace reads and registers provider metadata through the privileged MAC API", () => {
  assert.match(source, /\/platform\/mac\/hosting\/providers\?limit=50&offset=0/);
  assert.match(source, /method: "POST"/);
  assert.match(source, /Register capability manifest/);
  assert.match(source, /recent MFA step-up/);
  assert.match(source, /does not connect provider accounts or deploy resources/);
});

test("provider registry never accepts or renders raw provider credentials", () => {
  assert.match(source, /credentialRef/);
  assert.match(source, /vault:\/\/ulms\/providers/);
  assert.doesNotMatch(source, /accessToken\s*:/);
  assert.doesNotMatch(source, /apiSecret\s*:/);
});

test("platform provider registry calls do not carry an active tenant header", () => {
  assert.match(app, /!path\.startsWith\("\/platform\/mac\/hosting\/providers"\)/);
});
