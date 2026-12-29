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
  assert.equal(getModuleWorkspaceRoute("Master Admin Console", "MAC-001"), "mac");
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
