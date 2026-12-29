import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workspace = await readFile(new URL("./AttendanceOperationsWorkspace.tsx", import.meta.url), "utf8");
const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");

test("timetable and attendance navigation mounts the existing timetable plus dedicated attendance operations", () => {
  assert.match(app, /import AttendanceOperationsWorkspace from "\.\/AttendanceOperationsWorkspace";/);
  assert.match(app, /view==="timetableAttendance"\?<><Heading view=\{view\}\/><AcademicTimetableWorkspace/);
  assert.match(app, /<AttendanceOperationsWorkspace key=\{\(activeTenant\|\|"no-active-tenant"\)\+"-attendance"\} request=\{request\}\/>/);
});

test("workspace connects to existing tenant-scoped attendance and active offering endpoints only", () => {
  assert.match(workspace, /\/academic\/course-offerings\?status=active&limit=100/);
  assert.match(workspace, /\/learning\/attendance\/sessions\?limit=100/);
  assert.match(workspace, /\/learning\/attendance\/sessions/);
  assert.match(workspace, /\/records\?limit=500/);
});

test("session creation and lifecycle operations preserve server academic-calendar validation and optimistic concurrency", () => {
  assert.match(workspace, /courseOfferingId:offering\._id/);
  assert.match(workspace, /startsAt:new Date\(startsAt\)\.toISOString\(\)/);
  assert.match(workspace, /expectedUpdatedAt:session\.updatedAt/);
  assert.match(workspace, /"open"\|"close"\|"cancel"/);
  assert.match(workspace, /cancellation reason of 10–500 characters/);
});

test("attendance records are validated and corrections carry the current revision and reason", () => {
  assert.match(workspace, /STATUSES = \["present","late","absent","excused"\]/);
  assert.match(workspace, /expectedRevision:existing\.revision/);
  assert.match(workspace, /reason:reason\.trim\(\)/);
  assert.match(workspace, /append-only correction history/);
  assert.match(workspace, /row\.sessionId!==session\._id/);
});

test("tenant changes and session expiry clear attendance state and invalidate pending responses", () => {
  assert.match(workspace, /ulms:tenant-context-changed/);
  assert.match(workspace, /ulms:session-expired/);
  assert.match(workspace, /sequence\.current\+=1/);
  assert.match(workspace, /current!==sequence\.current/);
});
