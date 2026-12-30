import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getModuleWorkspaceRoute, getSupportedModuleWorkstreams } from "./module-workspace-route.mjs";

const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
const domain = await readFile(new URL("./DomainWorkspace.tsx", import.meta.url), "utf8");
const catalogSource = await readFile(new URL("./module-catalog-data.ts", import.meta.url), "utf8");
const declaration = "export const MODULE_CATALOG: readonly ModuleRecord[] = ";
const declarationIndex = catalogSource.indexOf(declaration);
assert.notEqual(declarationIndex, -1);
const arrayStart = catalogSource.indexOf("[", declarationIndex + declaration.length);
const arrayEnd = catalogSource.lastIndexOf("];");
const modules = JSON.parse(catalogSource.slice(arrayStart, arrayEnd + 1));

function declaredViews(source) {
  const match = source.match(/type View = ([^;]+);/);
  assert.ok(match, "App must declare its supported view union");
  return new Set(match[1].split("|").map(value => value.trim().replaceAll('"', "")));
}

test("all 16 catalogue workstreams resolve to a view declared by the real application shell", () => {
  const views = declaredViews(app);
  const workstreams = [...new Set(modules.map(module => module.workstream))];
  assert.equal(workstreams.length, 16);
  assert.deepEqual([...getSupportedModuleWorkstreams()].sort(), workstreams.sort());
  for (const workstream of workstreams) {
    const route = getModuleWorkspaceRoute(workstream);
    assert.ok(route, "Missing workspace route for " + workstream);
    assert.ok(views.has(route), "Route " + route + " for " + workstream + " is absent from App's View union");
  }
});

test("specialized platform and timetable destinations have explicit application mounts", () => {
  assert.match(app, /view==="timetable"\s*\?/);
  assert.match(app, /view==="mac"\s*\?/);
  assert.match(app, /view==="mad"\s*\?/);
  assert.match(app, /<AcademicTimetableWorkspace\b/);
  assert.match(app, /<MacDemoDataConsole\b/);
  assert.match(app, /<MadOperationsOverview\b/);
});

test("remaining catalogue destinations are covered by the generic domain workspace without pretending to be live", () => {
  const fallback = app.lastIndexOf("<DomainWorkspace");
  assert.ok(fallback >= 0, "Application must retain the generic domain workspace fallback");
  assert.match(domain, /eyebrow="INTEGRATION REQUIRED"/);
  assert.match(domain, /Not connected · unavailable for transactions/);
  assert.match(domain, /No sample records are shown/);
  for (const workstream of getSupportedModuleWorkstreams()) {
    const route = getModuleWorkspaceRoute(workstream);
    if (["timetable", "mac", "mad"].includes(route)) continue;
    assert.ok(domain.includes('"' + route + '"'), "DomainWorkspace must declare " + route);
  }
});

test("module catalogue selection keeps route navigation behind the registered route resolver", () => {
  assert.match(domain, /getModuleWorkspaceRoute\(selected\.workstream, selected\.id\)/);
  assert.match(domain, /onNavigate\?\.\(route\)/);
  assert.match(domain, /disabled=\{!onNavigate\}/);
});

const library = await readFile(new URL("./LibraryWorkspace.tsx", import.meta.url), "utf8");
const libraryDigital = await readFile(new URL("./LibraryDigitalResourcesWorkspace.tsx", import.meta.url), "utf8");
const staff = await readFile(new URL("./StaffProfileWorkspace.tsx", import.meta.url), "utf8");
const libraryController = await readFile(new URL("../../../services/api/src/library/library.controller.ts", import.meta.url), "utf8");
const libraryDigitalController = await readFile(new URL("../../../services/api/src/library/library-digital.controller.ts", import.meta.url), "utf8");
const staffController = await readFile(new URL("../../../services/api/src/people/staff-profile-record.controller.ts", import.meta.url), "utf8");

test("library catalogue and digital resource workspaces are mounted on the authenticated tenant route", () => {
  assert.match(app, /view==="library"\s*\?/);
  const mount = app.slice(app.indexOf('view==="library"'), app.lastIndexOf('view==="calendar"'));
  assert.match(mount, /<LibraryWorkspace\b/);
  assert.match(mount, /request=\{request\}/);
  assert.match(mount, /key=\{activeTenant\|\|"no-active-tenant"\}/);
  assert.match(library, /LibraryDigitalResourcesWorkspace/);
  assert.match(library, /\/library\/catalog/);
  assert.match(libraryDigital, /\/library\/digital-resources\/available/);
  assert.match(libraryDigital, /ulms:tenant-context-changed/);
  assert.match(libraryDigital, /ulms:session-expired/);
});

test("library frontend endpoints match permission-guarded backend controller routes", () => {
  assert.match(libraryController, /@Controller\("library\/catalog"\)/);
  assert.match(libraryController, /@Get\(\)[\s\S]*@RequireAccess\(\{ permissions: \["library\.catalog\.read"\] \}\)/);
  assert.match(libraryController, /@Post\(\)[\s\S]*@RequireAccess\(\{ permissions: \["library\.catalog\.create"\] \}\)/);
  assert.match(libraryDigitalController, /@Controller\("library\/digital-resources"\)/);
  assert.match(libraryDigitalController, /@Get\("available"\)[\s\S]*@RequireAccess\(\{permissions:\["library\.digital-resource\.access"\]\}\)/);
  assert.match(libraryDigitalController, /@Post\(\)[\s\S]*@RequireAccess\(\{permissions:\["library\.digital-resource\.manage"\]\}\)/);
});

test("staff profile workspace is mounted with tenant-bound state and matches server-side access contracts", () => {
  assert.match(app, /view==="staff"\s*\?/);
  const mount = app.slice(app.indexOf('view==="staff"'), app.lastIndexOf('view==="facultyPortal"'));
  assert.match(mount, /<StaffProfileWorkspace\b/);
  assert.match(mount, /request=\{request\}/);
  assert.match(mount, /key=\{activeTenant\|\|"no-active-tenant"\}/);
  assert.match(staff, /\/people\/staff\/.*\/profile/);
  assert.match(staff, /getActiveTenantId\(\)/);
  assert.match(staffController, /@Controller\("people\/staff"\)/);
  assert.match(staffController, /@Get\(":staffId\/profile"\)[\s\S]*people\.staff\.profile\.read/);
  assert.match(staffController, /@Put\(":staffId\/profile"\)[\s\S]*people\.staff\.profile\.manage/);
});
