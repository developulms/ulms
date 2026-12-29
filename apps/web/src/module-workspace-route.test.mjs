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

test("ACA-008 opens the dedicated timetable workspace", () => {
  assert.equal(getModuleWorkspaceRoute("Academic administration", "ACA-008"), "timetable");
  assert.equal(getModuleWorkspaceRoute("Academic administration", "ACA-001"), "academicAdmin");
});

test("MAC-003 opens the dedicated authorization policy workspace", () => {
  assert.equal(getModuleWorkspaceRoute("Master Admin Console", "MAC-003"), "policies");
  assert.equal(getModuleWorkspaceRoute("Master Admin Console", "MAC-001"), "tenantLifecycle");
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

test("implemented module families prefer dedicated application workspaces", () => {
  const expected = new Map([
    ["ACA-001", "academicAdmin"], ["ACA-004", "courses"], ["ACA-006", "admissions"],
    ["ACA-008", "timetable"], ["LRN-006", "gradebook"], ["REC-001", "gradebook"],
    ["COM-003", "notifications"], ["MAC-003", "policies"], ["INT-005", "hosting"],
    ["ANA-004", "search"]
  ]);
  for (const [moduleId, route] of expected) {
    const module = modules.find(item => item.id === moduleId);
    assert.ok(module, "Missing canonical module " + moduleId);
    assert.equal(getModuleWorkspaceRoute(module.workstream, module.id), route);
  }
});
