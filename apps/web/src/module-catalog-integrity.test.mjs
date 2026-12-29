import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getModuleWorkspaceRoute } from "./module-workspace-route.mjs";

async function readTable(path, startHeading, endHeading, idPattern = /^[A-Z]{3}-\d{3}$/) {
  const markdown = await readFile(new URL(path, import.meta.url), "utf8");
  const section = startHeading
    ? markdown.split(startHeading)[1]?.split(endHeading)[0] ?? ""
    : markdown;
  return section.split("\n")
    .filter(line => /^\|/.test(line))
    .map(line => line.split("|").slice(1, -1).map(cell => cell.trim()))
    .filter(row => idPattern.test(row[0] ?? ""));
}

const canonicalRows = await readTable("../../../docs/ULMS-91-Module-Catalog.md");
const matrixRows = await readTable(
  "../../../docs/frontend/91-module-frontend-traceability-matrix.md",
  "## Module-to-route matrix",
  "## Evidence rules"
);
const executionPath = "../../../docs/roadmap/91-module-parallel-execution-register-2026-12-20.md";
const executionRows = await readTable(executionPath);
const executionActiveRows = await readTable(executionPath, "## Active modules retained", "## Planned module dependency waves");
const executionWaveRows = await readTable(executionPath, "## Planned module dependency waves", "## Scheduling integrity");
const canonicalById = new Map(canonicalRows.map(row => [row[0], row]));

test("the canonical ULMS catalogue contains 91 unique atomic modules", () => {
  assert.equal(canonicalRows.length, 91);
  assert.equal(canonicalById.size, 91);
  assert.equal(new Set(canonicalRows.map(row => row[2])).size, 91);
});

test("the catalogue retains all 16 workstreams and the verified delivery split", () => {
  assert.equal(new Set(canonicalRows.map(row => row[1])).size, 16);
  assert.equal(canonicalRows.filter(row => row[4] === "In progress").length, 28);
  assert.equal(canonicalRows.filter(row => row[4] === "Planned").length, 63);
  assert.ok(canonicalRows.every(row => row[1] && row[2] && row[5]));
});

test("the parallel execution register schedules every canonical module exactly once", () => {
  const canonicalIds = canonicalRows.map(row => row[0]).sort();
  const executionIds = executionRows.map(row => row[0]).sort();
  assert.equal(executionRows.length, 91);
  assert.deepEqual(executionIds, canonicalIds);
  assert.equal(executionActiveRows.length, 28);
  assert.equal(executionWaveRows.length, 63);
  assert.equal(new Set(executionIds).size, 91);
});

test("every declared dependency resolves and the dependency graph is acyclic", () => {
  const dependencies = new Map(canonicalRows.map(row => [
    row[0],
    row[3] === "—" || !row[3] ? [] : row[3].split(",").map(value => value.trim())
  ]));
  for (const [id, values] of dependencies) {
    for (const dependency of values) {
      assert.ok(dependencies.has(dependency), id + " references missing dependency " + dependency);
    }
  }

  const visiting = new Set();
  const visited = new Set();
  function visit(id, path = []) {
    assert.ok(!visiting.has(id), "Dependency cycle: " + [...path, id].join(" -> "));
    if (visited.has(id)) return;
    visiting.add(id);
    for (const dependency of dependencies.get(id) ?? []) visit(dependency, [...path, id]);
    visiting.delete(id);
    visited.add(id);
  }
  for (const id of dependencies.keys()) visit(id);
  assert.equal(visited.size, 91);
});

test("the frontend traceability matrix mirrors every canonical module and registered route", () => {
  assert.equal(matrixRows.length, 91);
  assert.equal(new Set(matrixRows.map(row => row[0])).size, 91);
  for (const [id, name, workstream, status, route, dependencyText, acceptance] of matrixRows) {
    const canonical = canonicalById.get(id);
    assert.ok(canonical, "Unknown matrix module " + id);
    assert.equal(name, canonical[2], id + " name");
    assert.equal(workstream, canonical[1], id + " workstream");
    assert.equal(status, canonical[4], id + " status");
    assert.equal(route.replaceAll(String.fromCharCode(96), ""), getModuleWorkspaceRoute(workstream, id), id + " route");
    const matrixDependencies = dependencyText === "—" || !dependencyText
      ? []
      : dependencyText.split(",").map(value => value.trim()).sort();
    const canonicalDependencies = canonical[3] === "—" || !canonical[3]
      ? []
      : canonical[3].split(",").map(value => value.trim()).sort();
    assert.deepEqual(matrixDependencies, canonicalDependencies, id + " dependencies");
    assert.ok(acceptance.startsWith("Not verified"), id + " acceptance must remain evidence-gated");
  }
  assert.equal(matrixRows.filter(row => row[3] === "In progress").length, 28);
  assert.equal(matrixRows.filter(row => row[3] === "Planned").length, 63);
});
