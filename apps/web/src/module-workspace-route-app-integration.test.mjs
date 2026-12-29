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
  assert.match(domain, /getModuleWorkspaceRoute\(selected\.workstream\)/);
  assert.match(domain, /onNavigate\?\.\(route\)/);
  assert.match(domain, /disabled=\{!onNavigate\}/);
});
