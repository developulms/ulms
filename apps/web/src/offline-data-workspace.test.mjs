import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
const device = await readFile(new URL("./DeviceWorkspace.tsx", import.meta.url), "utf8");
const workspace = await readFile(new URL("./OfflineDataWorkspace.tsx", import.meta.url), "utf8");
const store = await readFile(new URL("./offline-data-store.mjs", import.meta.url), "utf8");

test("verified session subject and active tenant are passed into the device cache workspace", () => {
  assert.match(app, /subjectId,setSubjectId/);
  assert.match(app, /request<\{subjectId:string;tenantIds:string\[\];activeTenantId\?:string\}>\("\/auth\/session"\)/);
  assert.match(app, /setSubjectId\(session\.subjectId\)/);
  assert.match(app, /setSubjectId\(null\)/);
  assert.match(app, /tenantId=\{activeTenant\} subjectId=\{subjectId\}/);
  assert.match(device, /<OfflineDataWorkspace tenantId=\{tenantId\} subjectId=\{subjectId\}/);
});

test("offline data manager fails closed when identity or IndexedDB is unavailable", () => {
  assert.match(workspace, /if \(!tenantId \|\| !subjectId\)/);
  assert.match(workspace, /createOfflineDataStore\(\{ tenantId, subjectId \}\)/);
  assert.match(workspace, /ulms:session-expired/);
  assert.match(store, /IndexedDB is unavailable/);
  assert.doesNotMatch(store, /localStorage/);
  assert.doesNotMatch(store, /caches\.open/);
});

test("the browser UI explicitly communicates the non-encrypted data classification boundary", () => {
  assert.match(workspace, /Credentials, personal records, grades, submissions, transcripts, financial data and health data are rejected/);
  assert.match(workspace, /Browser storage is not encrypted/);
  assert.match(store, /published-course-material/);
  assert.match(store, /public-notice/);
});
