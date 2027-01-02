import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getModuleWorkspaceRoute } from "./module-workspace-route.mjs";

const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
const domain = await readFile(new URL("./DomainWorkspace.tsx", import.meta.url), "utf8");
const catalogue = await readFile(new URL("./module-catalog-data.ts", import.meta.url), "utf8");
const aiWorkspace = await readFile(new URL("./AIEducationProductsWorkspace.tsx", import.meta.url), "utf8");

function unionMembers(source, typeName) {
  const match = source.match(new RegExp("type " + typeName + " = ([^;]+);"));
  assert.ok(match, typeName + " must remain declared");
  return match[1].split("|").map(value => value.trim().replace(/^["']|["']$/g, ""));
}

function objectKeys(source, expression) {
  return [...source.matchAll(expression)].map(match => match[1]);
}

const declaration = "export const MODULE_CATALOG: readonly ModuleRecord[] = ";
const declarationIndex = catalogue.indexOf(declaration);
assert.notEqual(declarationIndex, -1, "the canonical module catalogue declaration must exist");
const arrayStart = catalogue.indexOf("[", declarationIndex + declaration.length);
const arrayEnd = catalogue.lastIndexOf("];");
assert.ok(arrayStart >= 0 && arrayEnd > arrayStart, "the canonical catalogue must contain a JSON-compatible record array");
const modules = JSON.parse(catalogue.slice(arrayStart, arrayEnd + 1));

const appViews = unionMembers(app, "View");
const navigationSource = app.split("const groups:")[1]?.split("const meta:")[0] ?? "";
const metadataSource = app.split("const meta:")[1]?.split("function viewFromLocation")[0] ?? "";
const navigationViews = objectKeys(navigationSource, /id:"([^"]+)"/g);
const metadataViews = objectKeys(metadataSource, /^\s*([A-Za-z][A-Za-z0-9]*):\{title:/gm);
const domainViews = unionMembers(domain, "DomainView");
const domainConfigSource = domain.split("const config:")[1]?.split("const workspaceShortcuts")[0] ?? "";
const domainConfigViews = objectKeys(domainConfigSource, /^\s*([A-Za-z][A-Za-z0-9]*):(?:\{|plannedWorkspace\()/gm);

test("every one of the 91 canonical modules resolves to a reachable application workspace", () => {
  assert.equal(modules.length, 91, "the programme must retain all 91 modules");
  assert.equal(new Set(modules.map(module => module.id)).size, 91, "module identifiers must be unique");
  const uncovered = [];
  for (const module of modules) {
    const route = getModuleWorkspaceRoute(module.workstream, module.id);
    if (!route || !appViews.includes(route) || !navigationViews.includes(route) || !metadataViews.includes(route)) {
      uncovered.push({ id: module.id, workstream: module.workstream, route: route ?? null });
      continue;
    }
    if (route === "mac" || route === "mad") continue;
    const dedicatedView = new RegExp("view\\s*===\\s*[\\\"']" + route + "[\\\"']");
    if (!domainViews.includes(route) && !domainConfigViews.includes(route) && !dedicatedView.test(app)) {
      uncovered.push({ id: module.id, workstream: module.workstream, route, reason: "no configured domain or dedicated workspace" });
    }
  }
  assert.deepEqual(uncovered, [], "every module must have a navigable, configured or dedicated workspace route");
});

test("each canonical module has a non-empty, explicit acceptance contract", () => {
  const missing = modules.filter(module => typeof module.acceptance !== "string" || !module.acceptance.trim());
  assert.deepEqual(missing.map(module => module.id), []);
});

test("the AI education workspace retains all ten approved specialist product identities", () => {
  const ids = ["lecturer", "curriculum", "assessment", "admissions", "matching", "essay", "career", "support", "research", "institutional"];
  for (const id of ids) {
    assert.match(aiWorkspace, new RegExp('id: "' + id + '"'));
  }
  assert.match(aiWorkspace, /Autonomous ULMS Lecturer/);
  assert.match(aiWorkspace, /AI Institutional Intelligence/);
});
