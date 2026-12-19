import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("./App.tsx", import.meta.url), "utf8");
const workspace = readFileSync(new URL("./AuthenticatedNotificationsWorkspace.tsx", import.meta.url), "utf8");
const api = readFileSync(new URL("../../../services/api/src/notifications/notifications.controller.ts", import.meta.url), "utf8");

test("notifications navigation resolves to the authenticated inbox workspace", () => {
  assert.match(app, /import AuthenticatedNotificationsWorkspace from "\.\/AuthenticatedNotificationsWorkspace"/);
  assert.match(app, /view==="notifications"\?<[\s\S]*?AuthenticatedNotificationsWorkspace[\s\S]*?request=\{request\}/);
});

test("inbox workspace validates responses and supports persisted read-state", () => {
  assert.match(workspace, /isInbox\(result\)/);
  assert.match(workspace, /\/notifications\/me\?limit=50/);
  assert.match(workspace, /method: "PATCH"/);
  assert.match(workspace, /ulms:tenant-context-changed/);
  assert.match(workspace, /ulms:session-expired/);
});

test("frontend distinguishes in-app persistence from external delivery", () => {
  assert.match(workspace, /External delivery is not implied/);
  assert.match(workspace, /Email, SMS, push delivery/);
});

test("notification API uses authenticated self-service and explicit send permission", () => {
  assert.match(api, /@Get\("me"\)[\s\S]*?@RequireAccess\(\{\}\)/);
  assert.match(api, /@Post\(\)[\s\S]*?communications\.notification\.send/);
  assert.match(api, /@Patch\("me\/:notificationId\/read"\)[\s\S]*?@RequireAccess\(\{\}\)/);
});
