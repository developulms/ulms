import test from "node:test";
import assert from "node:assert/strict";
import { FACULTY_WORKSPACE_GROUPS, filterFacultyWorkspaceGroups, getFacultyWorkspaceRoutes } from "./faculty-workspace.mjs";

test("provides unique faculty navigation across teaching and academic responsibilities", () => {
  const routes = getFacultyWorkspaceRoutes();
  assert.equal(new Set(routes).size, routes.length);
  assert.deepEqual(routes, ["learning", "assessment", "gradebook", "calendar", "organizations", "courses", "students", "staff", "records", "communications"]);
});
test("marks only API-backed academic calendar, organization and Gradebook entry points as connected", () => {
  const connected = FACULTY_WORKSPACE_GROUPS.flatMap(group => group.items.filter(item => item.status === "connected").map(item => item.id));
  assert.deepEqual(connected, ["gradebook", "calendar", "organizations", "courses"]);
  const partial = FACULTY_WORKSPACE_GROUPS.flatMap(group => group.items.filter(item => item.status === "partial").map(item => item.id));
  assert.deepEqual(partial, ["learning", "assessment", "staff"]);
});

test("filters faculty destinations by case-insensitive text across labels, descriptions and routes", () => {
  assert.deepEqual(filterFacultyWorkspaceGroups(undefined, "  GRADEBOOK ").flatMap(group => group.items.map(item => item.id)), ["assessment", "gradebook"]);
  assert.deepEqual(filterFacultyWorkspaceGroups(undefined, "published academic years").flatMap(group => group.items.map(item => item.id)), ["calendar"]);
  assert.deepEqual(filterFacultyWorkspaceGroups(undefined, "STUDENTS").flatMap(group => group.items.map(item => item.id)), ["students"]);
});

test("filters connected and pending destinations without relabeling their capabilities", () => {
  assert.deepEqual(filterFacultyWorkspaceGroups(undefined, "", "connected").flatMap(group => group.items.map(item => item.id)), ["gradebook", "calendar", "organizations", "courses"]);
  assert.deepEqual(filterFacultyWorkspaceGroups(undefined, "", "partial").flatMap(group => group.items.map(item => item.id)), ["learning", "assessment", "staff"]);
  assert.deepEqual(filterFacultyWorkspaceGroups(undefined, "", "workspace").flatMap(group => group.items.map(item => item.id)), ["students", "records", "communications"]);
});

test("returns no empty groups and does not mutate the source catalogue", () => {
  const before = JSON.stringify(FACULTY_WORKSPACE_GROUPS);
  assert.deepEqual(filterFacultyWorkspaceGroups(undefined, "no such faculty destination"), []);
  filterFacultyWorkspaceGroups(undefined, "academic", "connected");
  assert.equal(JSON.stringify(FACULTY_WORKSPACE_GROUPS), before);
});

test("faculty navigation never claims authentication merely because the role workspace is open", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("./FacultyWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /Faculty role workspace/);
  assert.doesNotMatch(source, /Authenticated workspace/);
  assert.match(source, /aria-label="Search faculty workspace destinations"/);
  assert.match(source, /aria-label="Filter faculty destinations by capability"/);
});

test("faculty workspace exposes a reset action while filters are active", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("./FacultyWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('query || capability !== "all"'));
  assert.ok(source.includes('setQuery(""); setCapability("all");'));
  assert.ok(source.includes("Clear filters"));
});

test("faculty courses destination is API-backed by the authenticated course offering workspace", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  const item = FACULTY_WORKSPACE_GROUPS.flatMap(group => group.items).find(entry => entry.id === "courses");
  assert.equal(item?.status, "connected");
  assert.match(source, /view==="courses"\?<CourseOfferingWorkspace key=\{activeTenant\|\|"no-active-tenant"\} request=\{request\}\/>/);
});


test("faculty capability descriptions reflect the implemented Learning assignment and submission APIs", () => {
 const items = FACULTY_WORKSPACE_GROUPS.flatMap(group => group.items);
 const learning = items.find(item => item.id === "learning");
 const assessment = items.find(item => item.id === "assessment");
 assert.equal(learning?.status, "partial");
 assert.match(learning.description, /student submissions, resubmissions and instructor feedback/);
 assert.match(learning.description, /attendance and discussion workflows remain pending/);
 assert.equal(assessment?.status, "partial");
 assert.match(assessment.description, /available in Learning/);
 assert.match(assessment.description, /Integrated assessment-to-gradebook linkage remains pending/);
 assert.doesNotMatch(learning.description, /student submissions remain pending/);
});


test("faculty UI does not label implemented Learning submission APIs as pending", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("./FacultyWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /Partially connected · additional domain workflows pending/);
  assert.doesNotMatch(source, /student submission API pending/);
});

test("faculty workspace describes the partial tenant-scoped staff profile API without overstating people-domain coverage", () => {
 const staff = FACULTY_WORKSPACE_GROUPS.flatMap(group => group.items).find(item => item.id === "staff");
 assert.equal(staff?.status, "partial");
 assert.match(staff.description, /Tenant-scoped staff profile read and optimistic update APIs are available/);
 assert.match(staff.description, /directory search, identity-link provisioning, employment lifecycle, approvals and credential management remain pending/);
});
