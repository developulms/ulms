import test from "node:test";
import assert from "node:assert/strict";
import { ROLE_WORKSPACES, getRoleWorkspaceRoutes } from "./role-workspaces.mjs";

test("defines all three dedicated role workspaces with unique destinations", () => {
  for (const view of ["academicAdmin", "universityManagement", "platformOperations"]) {
    const routes = getRoleWorkspaceRoutes(view);
    assert.ok(routes.length > 0);
    assert.equal(new Set(routes).size, routes.length);
  }
});
test("academic administration exposes all currently connected academic entry points", () => {
  const connected = ROLE_WORKSPACES.academicAdmin.groups.flatMap(g => g.items.filter(x => x.status === "connected").map(x => x.id));
  assert.deepEqual(connected, ["calendar", "calendarPolicies", "organizations", "gradebook"]);
});
test("platform operations distinguishes delivered console UI from pending platform APIs", () => {
  const groups = ROLE_WORKSPACES.platformOperations.groups;
  const consoles = groups.flatMap(g => g.items.filter(x => x.status === "console").map(x => x.id));
  assert.deepEqual(consoles, ["mac", "macEnvironment", "policies", "audit", "mad"]);
  assert.equal(groups[0].items.every(x => x.status === "console"), true);
  assert.equal(groups[1].items.every(x => x.status === "workspace"), true);
});
test("unknown role workspace returns no routes", () => {
  assert.deepEqual(getRoleWorkspaceRoutes("unknown"), []);
});
