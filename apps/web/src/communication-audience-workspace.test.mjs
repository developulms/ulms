import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workspace = await readFile(new URL("./CommunicationAudienceWorkspace.tsx", import.meta.url), "utf8");
const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");

test("communications route mounts the tenant-scoped audience workspace beside announcements", () => {
  assert.match(app, /import CommunicationAudienceWorkspace from "\.\/CommunicationAudienceWorkspace";/);
  assert.match(app, /view==="communications"&&activeTenant\?</);
  assert.match(app, /<CommunicationAudienceWorkspace key=\{activeTenant\+"-audiences"\} request=\{request\}\/>/);
});

test("audience workspace uses only the existing tenant-scoped segment API contract", () => {
  assert.match(workspace, /request\("\/communications\/audiences\/segments"\)/);
  assert.match(workspace, /method: "POST"/);
  assert.match(workspace, /\/communications\/audiences\/segments\//);
  assert.match(workspace, /\/preview/);
  assert.doesNotMatch(workspace, /\/delete|method:\s*"DELETE"/);
});

test("audience input is restricted to server-supported roles and bounded fields", () => {
  for (const role of ["student", "instructor", "faculty", "staff", "administrator", "librarian", "finance", "registrar"]) {
    assert.ok(workspace.includes('"'+role+'"'));
  }
  assert.match(workspace, /name\.trim\(\)\.length < 2/);
  assert.match(workspace, /name\.trim\(\)\.length > 100/);
  assert.match(workspace, /description\.trim\(\)\.length > 500/);
  assert.match(workspace, /normalizedRoles\.length > 7/);
});

test("tenant changes and session expiry invalidate in-flight audience requests and clear data", () => {
  assert.match(workspace, /ulms:tenant-context-changed/);
  assert.match(workspace, /ulms:session-expired/);
  assert.match(workspace, /sequence\.current \+= 1/);
  assert.match(workspace, /setSegments\(\[\]\)/);
});

test("audience preview exposes aggregate counts only, not membership records or delivery controls", () => {
  assert.match(workspace, /estimatedRecipients/);
  assert.match(workspace, /This is an estimate, not a recipient snapshot or delivery guarantee/);
  assert.doesNotMatch(workspace, /recipientEmail|memberEmail|membershipRecords|sendMessage|deliverMessage/);
});
