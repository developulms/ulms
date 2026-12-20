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

test("unknown and malformed workstreams fail closed without a guessed destination", () => {
  assert.equal(getModuleWorkspaceRoute("Unregistered workstream"), undefined);
  assert.equal(getModuleWorkspaceRoute("toString"), undefined);
  assert.equal(getModuleWorkspaceRoute("__proto__"), undefined);
  assert.equal(getModuleWorkspaceRoute(undefined), undefined);
  assert.equal(getModuleWorkspaceRoute(null), undefined);
});

test("PLT-003 resolves to the dedicated MAC configuration registry workspace", () => {
  assert.equal(getModuleWorkspaceRoute("Platform and tenant foundations", "PLT-003"), "macConfig");
});
