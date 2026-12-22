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
const canonicalSource = await readFile(new URL("../../../docs/modules/catalog.md", import.meta.url), "utf8");
const catalogueMirror = await readFile(new URL("../../../docs/ULMS-91-Module-Catalog.md", import.meta.url), "utf8");
const frontendMatrix = await readFile(new URL("../../../docs/frontend/91-module-frontend-traceability-matrix.md", import.meta.url), "utf8");
const matrixRows = await readTable(
  "../../../docs/frontend/91-module-frontend-traceability-matrix.md",
  "## Module-to-route matrix",
  "## Evidence rules"
);
const canonicalById = new Map(canonicalRows.map(row => [row[0], row]));

test("the canonical ULMS catalogue contains 91 unique atomic modules", () => {
  assert.equal(canonicalRows.length, 91);
  assert.equal(canonicalById.size, 91);
  assert.equal(new Set(canonicalRows.map(row => row[2])).size, 91);
});

test("the proposal catalogue mirrors the two documentation catalogues and 16 workstreams", async () => {\n  assert.equal(canonicalSource, catalogueMirror, "uppercase and lowercase canonical catalogues must be byte-identical");
  assert.equal(new Set(canonicalRows.map(row => row[1])).size, 16);
  assert.equal(canonicalRows.filter(row => row[4] === "In progress").length, 90);
  assert.equal(canonicalRows.filter(row => row[4] === "Planned").length, 1);
  assert.ok(canonicalRows.every(row => row[1] && row[2] && row[5]));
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
    assert.equal(route.replaceAll(String.fromCharCode(96), ""), getModuleWorkspaceRoute(workstream), id + " route");
    const matrixDependencies = dependencyText === "—" || !dependencyText
      ? []
      : dependencyText.split(",").map(value => value.trim()).sort();
    const canonicalDependencies = canonical[3] === "—" || !canonical[3]
      ? []
      : canonical[3].split(",").map(value => value.trim()).sort();
    assert.deepEqual(matrixDependencies, canonicalDependencies, id + " dependencies");
    assert.ok(acceptance.startsWith("Not verified"), id + " acceptance must remain evidence-gated");
  }
  assert.equal(matrixRows.filter(row => row[3] === "In progress").length, 90);
  assert.equal(matrixRows.filter(row => row[3] === "Planned").length, 1);
});

test("catalogue roll-ups and frontend traceability summary stay synchronized with row status", () => {
  for (const [label, document] of [
    ["canonical source", canonicalSource],
    ["catalogue mirror", catalogueMirror],
    ["frontend matrix", frontendMatrix]
  ]) {
    assert.match(document, /90 In progress/ , label + " must report 90 in-progress modules");
    assert.match(document, /1 Planned/ , label + " must report 1 planned module");
  }
  const totals = canonicalSource.split("## Catalog totals")[1]?.split("## Current foundation evidence")[0] ?? "";
  assert.ok(totals.includes("In-progress modules: 90 ("), "canonical source must list all 90 in-progress module IDs");
  assert.ok(totals.includes("Planned modules: 1 ("), "canonical source must list all 1 planned module ID");
  assert.doesNotMatch(totals, /In-progress modules: 64|Planned modules: 27/);
});
