import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getModuleWorkspaceRoute } from "./module-workspace-route.mjs";

const source = await readFile(new URL("./module-catalog-data.ts", import.meta.url), "utf8");
const declaration = "export const MODULE_CATALOG: readonly ModuleRecord[] = ";
const declarationIndex = source.indexOf(declaration);
assert.notEqual(declarationIndex, -1, "the approved module catalogue declaration must exist");
const arrayStart = source.indexOf("[", declarationIndex + declaration.length);
const arrayEnd = source.lastIndexOf("];");
assert.ok(arrayStart >= 0 && arrayEnd > arrayStart, "the module catalogue must be a parseable JSON array");
const modules = JSON.parse(source.slice(arrayStart, arrayEnd + 1));
const moduleIds = new Set(modules.map(module => module.id));

test("the approved ULMS catalogue retains all 91 modules", () => {
  assert.equal(modules.length, 91);
});

test("every catalogue module has a unique, non-empty identifier", () => {
  assert.ok(modules.every(module => typeof module.id === "string" && module.id.trim().length > 0));
  assert.equal(moduleIds.size, modules.length, "module identifiers must not collide");
});

test("every declared module dependency resolves to a catalogue module", () => {
  const unresolved = modules.flatMap(module =>
    module.dependencies
      .filter(dependency => !moduleIds.has(dependency))
      .map(dependency => module.id + " -> " + dependency)
  );
  assert.deepEqual(unresolved, [], "module dependencies must not reference missing catalogue entries");
});

test("every module belongs to a workstream with a registered frontend destination", () => {
  const workstreams = [...new Set(modules.map(module => module.workstream))];
  for (const workstream of workstreams) {
    assert.ok(getModuleWorkspaceRoute(workstream), "Missing frontend destination for " + workstream);
  }
});
