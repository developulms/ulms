import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
const routes = await readFile(new URL("./module-workspace-route.mjs", import.meta.url), "utf8");
const catalog = await readFile(new URL("./module-catalog-data.ts", import.meta.url), "utf8");

const viewDeclaration = app.match(/type View = ([^;]+);/);
assert.ok(viewDeclaration, "the application must declare its canonical workspace view type");

const destinations = [...routes.matchAll(/"[^"]+"\s*:\s*"([A-Za-z][A-Za-z0-9]*)"/g)]
  .map(([, destination]) => destination);
const navigationDestinations = new Set(
  [...app.matchAll(/\{id:"([A-Za-z][A-Za-z0-9]*)",label:/g)].map(([, id]) => id)
);

const catalogDeclaration = "export const MODULE_CATALOG: readonly ModuleRecord[] = ";
const catalogStart = catalog.indexOf(catalogDeclaration);
assert.notEqual(catalogStart, -1, "the canonical 91-module catalogue must exist");
const arrayStart = catalog.indexOf("[", catalogStart + catalogDeclaration.length);
const arrayEnd = catalog.lastIndexOf("];");
const modules = JSON.parse(catalog.slice(arrayStart, arrayEnd + 1));

test("every catalogue workstream resolves to a declared application view", () => {
  const workstreams = [...new Set(modules.map(module => module.workstream))];
  for (const workstream of workstreams) {
    const entry = routes.match(
      new RegExp('"' + workstream.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + '"\\s*:\\s*"([A-Za-z][A-Za-z0-9]*)"')
    );
    assert.ok(entry, "Missing workspace route for catalogue workstream: " + workstream);
    assert.ok(
      viewDeclaration[1].includes('"' + entry[1] + '"'),
      workstream + " resolves to undeclared application view " + entry[1]
    );
  }
});

test("every catalogue workspace destination is reachable from application navigation", () => {
  assert.ok(destinations.length > 0, "the workstream route registry must not be empty");
  for (const destination of new Set(destinations)) {
    assert.ok(
      viewDeclaration[1].includes('"' + destination + '"'),
      "Route destination must be part of the canonical View type: " + destination
    );
    assert.ok(
      navigationDestinations.has(destination),
      "Route destination must be reachable from workspace navigation: " + destination
    );
  }
});

test("the 16 canonical workstreams retain distinct fallback destinations", () => {
  const registry = routes.match(/const WORKSTREAM_ROUTES = Object\.freeze\(\{([\s\S]*?)\}\);/);
  assert.ok(registry, "the workstream fallback registry must exist");
  const entries = [...registry[1].matchAll(/"([^"]+)"\s*:\s*"([A-Za-z][A-Za-z0-9]*)"/g)];
  assert.equal(entries.length, 16);
  const destinations = entries.map(([, , destination]) => destination);
  assert.equal(new Set(destinations).size, destinations.length, "each workstream fallback must remain distinct");
});

test("all 91 module-aware destinations are declared and reachable", async () => {
  const { getModuleWorkspaceRoute } = await import("./module-workspace-route.mjs");
  assert.equal(modules.length, 91);
  for (const module of modules) {
    const destination = getModuleWorkspaceRoute(module.workstream, module.id);
    assert.ok(viewDeclaration[1].includes('"' + destination + '"'), module.id + " must resolve to a declared View");
    assert.ok(navigationDestinations.has(destination), module.id + " must resolve to a navigable workspace");
  }
});
