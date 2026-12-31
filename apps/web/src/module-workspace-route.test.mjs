import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getModuleWorkspaceRoute, getSupportedModuleWorkstreams } from "./module-workspace-route.mjs";

const source = await readFile(new URL("./module-catalog-data.ts", import.meta.url), "utf8");
const declaration = "export const MODULE_CATALOG: readonly ModuleRecord[] = ";
const declarationIndex = source.indexOf(declaration);
assert.notEqual(declarationIndex, -1);
const arrayStart = source.indexOf("[", declarationIndex + declaration.length);
const arrayEnd = source.lastIndexOf("];");
const modules = JSON.parse(source.slice(arrayStart, arrayEnd + 1));

test("every catalogue workstream resolves to a real application workspace", () => {
  const workstreams = [...new Set(modules.map(module => module.workstream))];
  assert.equal(workstreams.length, 16);
  for (const workstream of workstreams) {
    assert.ok(getModuleWorkspaceRoute(workstream), "Missing workspace route for " + workstream);
  }
  assert.deepEqual([...getSupportedModuleWorkstreams()].sort(), workstreams.sort());
});

test("ACA modules open the most relevant academic workspace", () => {
  const expected = new Map([
    ["ACA-001", "academicAdmin"], ["ACA-002", "organizations"],
    ["ACA-003", "academicStructure"], ["ACA-004", "courses"],
    ["ACA-005", "courses"], ["ACA-006", "admissions"],
    ["ACA-007", "academicAdmin"], ["ACA-008", "timetable"]
  ]);
  for (const [moduleId, route] of expected) assert.equal(getModuleWorkspaceRoute("Academic administration", moduleId), route);
});

test("learning and academic-record modules use purpose-specific workspaces", () => {
  const expected = new Map([
    ["LRN-001", "learning"], ["LRN-002", "learningContent"],
    ["LRN-003", "learningContent"], ["LRN-004", "assessment"],
    ["LRN-005", "assessment"], ["LRN-006", "gradebook"],
    ["LRN-007", "timetableAttendance"], ["LRN-008", "learning"],
    ["REC-001", "gradebook"], ["REC-002", "gradebook"],
    ["REC-003", "records"], ["REC-004", "records"], ["REC-005", "records"]
  ]);
  for (const [moduleId, route] of expected) assert.equal(getModuleWorkspaceRoute("unused", moduleId), route);
});

test("MAC, MAD and operations modules route to their dedicated governance surfaces", () => {
  const expected = new Map([
    ["MAC-001", "tenantLifecycle"], ["MAC-002", "macEnvironment"],
    ["MAC-003", "policies"], ["MAC-004", "integrations"], ["MAC-005", "mac"],
    ["MAD-001", "mad"], ["MAD-002", "mad"], ["MAD-003", "mad"],
    ["MAD-004", "mad"], ["MAD-005", "mad"],
    ["OPS-002", "mad"], ["OPS-003", "mad"], ["OPS-006", "platformOperations"]
  ]);
  for (const [moduleId, route] of expected) assert.equal(getModuleWorkspaceRoute("unused", moduleId), route);
});

test("unknown and malformed workstreams fail closed without a guessed destination", () => {
  assert.equal(getModuleWorkspaceRoute("Unregistered workstream"), undefined);
  assert.equal(getModuleWorkspaceRoute("toString"), undefined);
  assert.equal(getModuleWorkspaceRoute("__proto__"), undefined);
  assert.equal(getModuleWorkspaceRoute(undefined), undefined);
  assert.equal(getModuleWorkspaceRoute(null), undefined);
});

test("module catalog passes the selected module ID to its workspace resolver", async () => {
  const catalog = await readFile(new URL("./ModuleCatalog.tsx", import.meta.url), "utf8");
  assert.match(catalog, /getModuleWorkspaceRoute\(selected\.workstream, selected\.id\)/);
});

test("every catalogue module resolves to a module-aware workspace destination", () => {
  assert.equal(modules.length, 91);
  for (const module of modules) {
    assert.equal(typeof getModuleWorkspaceRoute(module.workstream, module.id), "string", "Missing route for " + module.id);
  }
});

test("dedicated routes override broad workstream defaults", () => {
  assert.equal(getModuleWorkspaceRoute("Academic administration", "ACA-008"), "timetable");
  assert.equal(getModuleWorkspaceRoute("Master Admin Console", "MAC-003"), "policies");
  assert.equal(getModuleWorkspaceRoute("Master Admin Console", "MAC-001"), "tenantLifecycle");
});

test("every module route targets a view declared by the authenticated application shell", async () => {
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  const declaration = app.match(/type View = ([^;]+);/);
  assert.ok(declaration, "Application View union must be present");
  const supportedViews = new Set(
    declaration[1].split("|").map(value => value.trim().replace(/^"|"$/g, ""))
  );
  for (const module of modules) {
    const route = getModuleWorkspaceRoute(module.workstream, module.id);
    assert.ok(supportedViews.has(route), module.id + " resolves to undeclared application view " + route);
  }
});
