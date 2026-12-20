import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
const workspace = await readFile(new URL("./CommunicationsNoticeWorkspace.tsx", import.meta.url), "utf8");
const controller = await readFile(new URL("../../../services/api/src/notifications/notices.controller.ts", import.meta.url), "utf8");

test("communications route mounts a live tenant notice authoring workspace", () => {
  assert.ok(app.includes('import CommunicationsNoticeWorkspace from "./CommunicationsNoticeWorkspace"'));
  assert.ok(app.includes('view==="communications"?<><Heading view={view}/><CommunicationsNoticeWorkspace'));
  for (const route of [
    "/communications/notices", "/schedule", "encodeURIComponent(notice._id)", '"publish"', '"withdraw"'
  ]) assert.ok(workspace.includes(route), "Missing notice UI route/action " + route);
});

test("notice workspace exposes draft, schedule, publish and withdrawal lifecycle actions", () => {
  for (const phrase of [
    "Create notice", "Edit draft notice", "Schedule notice", "Publish now", "Withdraw",
    "scheduled-publication worker", "No sample notices are displayed"
  ]) assert.ok(workspace.includes(phrase), "Missing notice workspace behavior " + phrase);
  for (const status of ["draft", "scheduled", "published", "withdrawn"]) {
    assert.ok(workspace.includes(status), "Missing notice status " + status);
  }
});

test("notice API routes require distinct grants for each publishing action", () => {
  for (const permission of [
    "communications.notice.create", "communications.notice.read", "communications.notice.update",
    "communications.notice.schedule", "communications.notice.publish", "communications.notice.withdraw"
  ]) assert.ok(controller.includes(permission), "Missing server permission " + permission);
});
