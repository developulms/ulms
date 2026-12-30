import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./module-catalog-data.ts", import.meta.url), "utf8");
const component = await readFile(new URL("./ModuleCatalog.tsx", import.meta.url), "utf8");
const declaration = "export const MODULE_CATALOG: readonly ModuleRecord[] = ";
const declarationIndex = source.indexOf(declaration);
assert.notEqual(declarationIndex, -1, "the canonical module catalogue declaration must exist");
const arrayStart = source.indexOf("[", declarationIndex + declaration.length);
const arrayEnd = source.lastIndexOf("];");
assert.ok(arrayStart >= 0 && arrayEnd > arrayStart, "the module catalogue must contain a JSON-compatible record array");
const modules = JSON.parse(source.slice(arrayStart, arrayEnd + 1));

test("the canonical catalogue contains 91 unique atomic modules", () => {
  assert.equal(modules.length, 91);
  const ids = modules.map(module => module.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.every(id => /^[A-Z]{3}-\\d{3}$/.test(id)));
});

test("module statuses match the current 91-in-progress and 0-planned proposal baseline", () => {
  assert.equal(modules.filter(module => module.status === "In progress").length, 91);
  assert.equal(modules.filter(module => module.status === "Planned").length, 0);
  assert.ok(modules.every(module => ["In progress", "Planned"].includes(module.status)));
});

test("all dependencies resolve to catalogue IDs and contain no self-reference", () => {
  const ids = new Set(modules.map(module => module.id));
  for (const module of modules) {
    assert.ok(Array.isArray(module.dependencies), module.id + " dependencies must be an array");
    assert.equal(new Set(module.dependencies).size, module.dependencies.length, module.id + " has duplicate dependencies");
    for (const dependency of module.dependencies) {
      assert.ok(ids.has(dependency), module.id + " references missing dependency " + dependency);
      assert.notEqual(dependency, module.id, module.id + " cannot depend on itself");
    }
  }
});

test("every module has a workstream, name and acceptance criterion", () => {
  for (const module of modules) {
    assert.equal(typeof module.workstream, "string");
    assert.ok(module.workstream.trim().length > 0, module.id + " requires a workstream");
    assert.equal(typeof module.name, "string");
    assert.ok(module.name.trim().length > 0, module.id + " requires a name");
    assert.equal(typeof module.acceptance, "string");
    assert.ok(module.acceptance.trim().length > 0, module.id + " requires acceptance criteria");
  }
  assert.equal(new Set(modules.map(module => module.workstream)).size, 16);
});

test("module catalogue filters share the tested domain filter and reset stale selection", () => {
  assert.match(component, /filterDomainModules\\(/);
  assert.match(component, /setSelectedId\\(null\\)/);
  assert.match(component, /Clear filters/);
  assert.match(component, /role="status" aria-live="polite"/);
  assert.match(component, /aria-pressed=\\{selectedId===module\\.id\\}/);
});

test("module detail exposes a route to its owning operational workspace", () => {
  assert.match(component, /getModuleWorkspaceRoute\\(selected\\.workstream, selected\\.id\\)/);
  assert.match(component, /Open \\{selected\\.name\\} workspace/);
  assert.match(component, /onNavigate\\?\\.\\(route\\)/);
});

test("every canonical module resolves to an application navigation destination", async () => {
  const { getModuleWorkspaceRoute } = await import("./module-workspace-route.mjs");
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  for (const module of modules) {
    const route = getModuleWorkspaceRoute(module.workstream, module.id);
    assert.equal(typeof route, "string", module.id + " must resolve to a route");
    assert.ok(app.includes('id:"' + route + '"'), module.id + " route " + route + " must exist in application navigation");
  }
});

test("domain workspace module details also navigate to the owning workspace", async () => {
  const domainWorkspace = await readFile(new URL("./DomainWorkspace.tsx", import.meta.url), "utf8");
  assert.match(domainWorkspace, /getModuleWorkspaceRoute\\(selected\\.workstream, selected\\.id\\)/);
  assert.match(domainWorkspace, /Open \\{selected\\.name\\} workspace/);
  assert.match(domainWorkspace, /onNavigate\\?\\.\\(route\\)/);
});

test("catalogue dependency references are actionable and open the referenced module detail", () => {
  assert.match(component, /className="dependency-link"/);
  assert.match(component, /onClick=\\{\\(\\) => setSelectedId\\(dep\\)\\}/);
  assert.match(component, /aria-label=\\{"View dependency " \\+ dep\\}/);
});


test("the module dependency graph is acyclic and can be safely ordered", () => {
  const byId = new Map(modules.map(module => [module.id, module]));
  const visiting = new Set();
  const visited = new Set();
  function visit(id, trail = []) {
    assert.ok(!visiting.has(id), "dependency cycle detected: " + [...trail, id].join(" -> "));
    if (visited.has(id)) return;
    visiting.add(id);
    for (const dependency of byId.get(id).dependencies) visit(dependency, [...trail, id]);
    visiting.delete(id);
    visited.add(id);
  }
  for (const module of modules) visit(module.id);
  assert.equal(visited.size, modules.length);
});


test("every canonical workstream resolves to a real application navigation route", async () => {
  const { getModuleWorkspaceRoute, getSupportedModuleWorkstreams } = await import("./module-workspace-route.mjs");
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  const workstreams = [...new Set(modules.map(module => module.workstream))].sort();
  assert.deepEqual([...getSupportedModuleWorkstreams()].sort(), workstreams);
  for (const workstream of workstreams) {
    const route = getModuleWorkspaceRoute(workstream);
    assert.equal(typeof route, "string", workstream + " must resolve to a workspace route");
    assert.ok(app.includes('id:"' + route + '"'), workstream + " route " + route + " must exist in application navigation");
  }
});

test("MAD-001 starts only the API liveness/readiness slice on this branch", () => {
  const module = modules.find(item => item.id === "MAD-001");
  assert.ok(module);
  assert.equal(module.status, "In progress");
  assert.deepEqual(module.dependencies, ["OPS-002", "OPS-003"]);
  assert.match(module.acceptance, /serving API instance/);
});

test("ANA-004 begins with tenant-safe query and index policy only", () => {
  const module = modules.find(item => item.id === "ANA-004");
  assert.ok(module);
  assert.equal(module.status, "In progress");
  assert.deepEqual(module.dependencies, ["IAM-004", "PLT-001"]);
  assert.match(module.acceptance, /source reauthorization/);
});
