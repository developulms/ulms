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


test("every catalogue entry has a supported delivery status and actionable acceptance criteria", () => {
  for (const module of modules) {
    assert.ok(["In progress", "Planned"].includes(module.status), module.id + " has an unsupported status");
    assert.ok(typeof module.acceptance === "string" && module.acceptance.trim().length > 0,
      module.id + " must retain explicit acceptance criteria");
    assert.ok(Array.isArray(module.dependencies), module.id + " dependencies must be an array");
  }
});

test("the complete module dependency graph is acyclic", () => {
  const byId = new Map(modules.map(module => [module.id, module]));
  const visiting = new Set();
  const visited = new Set();

  function visit(id, path = []) {
    assert.ok(!visiting.has(id), "Dependency cycle detected: " + [...path, id].join(" -> "));
    if (visited.has(id)) return;
    const module = byId.get(id);
    assert.ok(module, "Dependency must resolve before graph traversal: " + id);
    visiting.add(id);
    for (const dependency of module.dependencies) visit(dependency, [...path, id]);
    visiting.delete(id);
    visited.add(id);
  }

  for (const module of modules) visit(module.id);
  assert.equal(visited.size, modules.length, "every catalogue module must be covered by dependency validation");
});

test("structured module catalog matches the canonical Markdown catalog", async () => {
  const markdown = await readFile(new URL("../../../docs/ULMS-91-Module-Catalog.md", import.meta.url), "utf8");
  const rows = markdown.split("\n")
  const rows = table.split("\n")
  const rows = table.split("\n")
    .filter(line => /^\|\s*[A-Z]{3}-\d{3}\s*\|/.test(line))
    .map(line => line.split("|").slice(1, -1).map(cell => cell.trim()));
  assert.equal(rows.length, 91, "canonical Markdown catalog must retain all 91 modules");
  const byId = new Map(modules.map(module => [module.id, module]));
  for (const [id, workstream, name, dependencyText, status, acceptance] of rows) {
    const module = byId.get(id);
    assert.ok(module, "missing structured module " + id);
    assert.equal(module.workstream, workstream, id + " workstream must match");
    assert.equal(module.name, name, id + " name must match");
    const dependencies = dependencyText === "—" || !dependencyText ? [] : dependencyText.split(",").map(value => value.trim()).sort();
    assert.deepEqual([...module.dependencies].sort(), dependencies, id + " dependencies must match");
    assert.equal(module.status, status, id + " delivery status must match");
    assert.equal(module.acceptance, acceptance, id + " acceptance evidence must match");
  }
});


test("frontend traceability matrix stays synchronized with every canonical module and route", async () => {
  const matrix = await readFile(new URL("../../../docs/frontend/91-module-frontend-traceability-matrix.md", import.meta.url), "utf8");
  const table = matrix.split("## Module-to-route matrix")[1]?.split("## Evidence rules")[0] ?? "";
    .filter(line => /^\\|\\s*[A-Z]{3}-\\d{3}\\s*\\|/.test(line))
    .map(line => line.split("|").slice(1, -1).map(cell => cell.trim()));
  assert.equal(rows.length, 91, "traceability matrix must contain exactly 91 module rows");
  assert.equal(new Set(rows.map(row => row[0])).size, 91, "traceability matrix module IDs must be unique");
  const byId = new Map(modules.map(module => [module.id, module]));
  for (const [id, name, workstream, status, route, dependencyText, acceptance] of rows) {
    const module = byId.get(id);
    assert.ok(module, "traceability matrix contains unknown module " + id);
    assert.equal(name, module.name, id + " name must match the canonical catalogue");
    assert.equal(workstream, module.workstream, id + " workstream must match the canonical catalogue");
    assert.equal(status, module.status, id + " roadmap status must match the canonical catalogue");
    assert.equal(route.replace(/\x60/g, ""), getModuleWorkspaceRoute(workstream),
      id + " route must match the registered workstream destination");
    const dependencies = dependencyText === "—" || !dependencyText ? [] : dependencyText.split(",").map(value => value.trim()).sort();
    assert.deepEqual(dependencies, [...module.dependencies].sort(), id + " dependencies must match the canonical catalogue");
    assert.equal(acceptance, "Not verified", id + " must not be promoted without module-specific acceptance evidence");
  }
  assert.equal(rows.filter(row => row[3] === "In progress").length, 12);
  assert.equal(rows.filter(row => row[3] === "Planned").length, 79);
});
