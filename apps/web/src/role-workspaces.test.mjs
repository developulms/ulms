import test from "node:test";
import assert from "node:assert/strict";
import { ROLE_WORKSPACES, filterRoleWorkspaceGroups, getRoleWorkspaceRoutes } from "./role-workspaces.mjs";

test("defines all three dedicated role workspaces with unique destinations", () => {
  for (const view of ["academicAdmin", "universityManagement", "platformOperations"]) {
    const routes = getRoleWorkspaceRoutes(view);
    assert.ok(routes.length > 0);
    assert.equal(new Set(routes).size, routes.length);
  }
});
test("academic administration exposes all currently connected academic entry points", () => {
  const connected = ROLE_WORKSPACES.academicAdmin.groups.flatMap(g => g.items.filter(x => x.status === "connected").map(x => x.id));
  assert.deepEqual(connected, ["calendar", "calendarPolicies", "organizations", "institutionalResources", "academicStructure", "admissions", "courses", "enrolment", "gradebook"]);
});
test("platform operations distinguishes delivered console UI from pending platform APIs", () => {
  const groups = ROLE_WORKSPACES.platformOperations.groups;
  const consoles = groups.flatMap(g => g.items.filter(x => x.status === "console").map(x => x.id));
  assert.deepEqual(consoles, ["mac", "macEnvironment", "policies", "mad"]);
  const connected = groups.flatMap(g => g.items.filter(x => x.status === "connected").map(x => x.id));
  assert.deepEqual(connected, ["audit"]);
  assert.equal(groups[0].items.filter(x => x.status === "console").length, 4);
  assert.equal(groups[0].items.find(x => x.id === "audit")?.status, "connected");
  assert.equal(groups[1].items.every(x => x.status === "workspace"), true);
});
test("unknown role workspace returns no routes", () => {
  assert.deepEqual(getRoleWorkspaceRoutes("unknown"), []);
});

test("filters role destinations by case-insensitive text in labels, descriptions and route IDs", () => {
  const groups = ROLE_WORKSPACES.academicAdmin.groups;
  assert.deepEqual(filterRoleWorkspaceGroups(groups, " APPLICANT INTAKE ").flatMap(g => g.items.map(x => x.id)), ["admissions"]);
  assert.deepEqual(filterRoleWorkspaceGroups(groups, "academic years").flatMap(g => g.items.map(x => x.id)), ["calendar"]);
});

test("keeps connected, console and pending capability classes distinct", () => {
  const academic = ROLE_WORKSPACES.academicAdmin.groups;
  assert.deepEqual(filterRoleWorkspaceGroups(academic, "", "connected").flatMap(g => g.items.map(x => x.id)), ["calendar", "calendarPolicies", "organizations", "institutionalResources", "academicStructure", "admissions", "courses", "enrolment", "gradebook"]);
  const platform = ROLE_WORKSPACES.platformOperations.groups;
  assert.deepEqual(filterRoleWorkspaceGroups(platform, "", "console").flatMap(g => g.items.map(x => x.id)), ["mac", "macEnvironment", "policies", "mad"]);
  assert.deepEqual(filterRoleWorkspaceGroups(platform, "", "connected").flatMap(g => g.items.map(x => x.id)), ["audit"]);
  assert.deepEqual(filterRoleWorkspaceGroups(platform, "", "workspace").flatMap(g => g.items.map(x => x.id)), ["identityAccess", "tenantLifecycle", "tenant", "integrations", "hosting", "aiGateway", "agents", "marketplace", "partners", "billing"]);
});

test("returns empty results and preserves immutable role catalogues", () => {
  const groups = ROLE_WORKSPACES.universityManagement.groups;
  const before = JSON.stringify(groups);
  assert.deepEqual(filterRoleWorkspaceGroups(groups, "no such destination"), []);
  filterRoleWorkspaceGroups(groups, "people", "workspace");
  assert.equal(JSON.stringify(groups), before);
});

test("role workspace exposes a reset action while filters are active", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("./RoleWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('query || capability !== "all"'));
  assert.ok(source.includes('setQuery(""); setCapability("all");'));
  assert.ok(source.includes("Clear filters"));
});


test("API-backed role capability labels correspond to mounted frontend workspaces and registered backend controllers", async () => {
  const { readFile } = await import("node:fs/promises");
  const [app, rootModule, academicModule, admissionsModule, platformModule, auditConsole] = await Promise.all([
    readFile(new URL("./App.tsx", import.meta.url), "utf8"),
    readFile(new URL("../../../services/api/src/app.module.ts", import.meta.url), "utf8"),
    readFile(new URL("../../../services/api/src/academic/academic.module.ts", import.meta.url), "utf8"),
    readFile(new URL("../../../services/api/src/admissions/admissions.module.ts", import.meta.url), "utf8"),
    readFile(new URL("../../../services/api/src/platform-admin/platform-admin.module.ts", import.meta.url), "utf8"),
    readFile(new URL("./MacPlatformAuditConsole.tsx", import.meta.url), "utf8")
  ]);
  for (const [view, component] of [["academicStructure", "CurriculumWorkspace"], ["admissions", "AdmissionsWorkspace"], ["courses", "CourseOfferingWorkspace"], ["enrolment", "EnrollmentWorkspace"]]) {
    assert.ok(app.includes(component), view + " must mount its dedicated API workspace");
  }
  assert.match(rootModule, /imports:[\\s\\S]*AcademicModule[\\s\\S]*AdmissionsModule/);
  for (const controller of ["AcademicCurriculumController", "AcademicCourseController", "AcademicCourseOfferingController", "StudentEnrollmentController"]) {
    assert.ok(academicModule.includes(controller), controller + " must be registered in AcademicModule");
  }
  assert.ok(admissionsModule.includes("AdmissionsController"));
  assert.ok(platformModule.includes("PlatformAuditReadController"));
  assert.ok(auditConsole.includes("/platform/mac/audit/events"));
});
