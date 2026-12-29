import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workspace = await readFile(new URL("./NotificationPreferencesWorkspace.tsx", import.meta.url), "utf8");
const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");

test("settings route retains local presentation settings and mounts authenticated notification preferences", () => {
  assert.match(app, /import NotificationPreferencesWorkspace from "\.\/NotificationPreferencesWorkspace";/);
  assert.match(app, /view==="settings"\?<><PreferencesWorkspace\/><NotificationPreferencesWorkspace request=\{request\}\/>/);
});

test("workspace uses only the authenticated user's notification preference endpoints", () => {
  assert.match(workspace, /request<unknown>\("\/notifications\/preferences\/me"\)/);
  assert.match(workspace, /method: "PUT"/);
  assert.match(workspace, /expectedUpdatedAt/);
  assert.doesNotMatch(workspace, /\/users\/|\/members\/|recipientId|otherUserId/);
});

test("the delivery matrix matches the backend's four categories and three channels", () => {
  for (const category of ["academic", "finance", "service", "system"]) assert.ok(workspace.includes('"'+category+'"'));
  for (const channel of ["inApp", "email", "push"]) assert.ok(workspace.includes('"'+channel+'"'));
  assert.match(workspace, /matrix\.system\.inApp !== true/);
});

test("system in-app notices cannot be disabled in the user interface", () => {
  assert.match(workspace, /category === "system" && channel === "inApp"/);
  assert.match(workspace, /disabled=\{saving \|\| \(category === "system" && channel === "inApp"\)\}/);
});

test("tenant changes, session expiry and concurrent updates cannot silently apply stale preferences", () => {
  assert.match(workspace, /getActiveTenantId\(\)/);
  assert.match(workspace, /ulms:tenant-context-changed/);
  assert.match(workspace, /ulms:session-expired/);
  assert.match(workspace, /current !== sequence\.current/);
  assert.match(workspace, /Preferences changed in another session/);
});
