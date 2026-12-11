import test from "node:test";
import assert from "node:assert/strict";
import { FACULTY_WORKSPACE_GROUPS, getFacultyWorkspaceRoutes } from "./faculty-workspace.mjs";

test("provides unique faculty navigation across teaching and academic responsibilities", () => {
  const routes = getFacultyWorkspaceRoutes();
  assert.equal(new Set(routes).size, routes.length);
  assert.deepEqual(routes, ["learning", "assessment", "gradebook", "calendar", "organizations", "courses", "students", "records", "communications"]);
});
test("marks only API-backed academic calendar, organization and Gradebook entry points as connected", () => {
  const connected = FACULTY_WORKSPACE_GROUPS.flatMap(group => group.items.filter(item => item.status === "connected").map(item => item.id));
  assert.deepEqual(connected, ["gradebook", "calendar", "organizations"]);
});
