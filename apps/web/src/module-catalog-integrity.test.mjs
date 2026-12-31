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

test("the proposal catalogue retains all 16 workstreams and its delivery split", () => {
  assert.equal(new Set(canonicalRows.map(row => row[1])).size, 16);
  assert.equal(canonicalRows.filter(row => row[4] === "In progress").length, 91);
  assert.equal(canonicalRows.filter(row => row[4] === "Planned").length, 0);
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
  assert.equal(matrixRows.filter(row => row[3] === "In progress").length, 91);
  assert.equal(matrixRows.filter(row => row[3] === "Planned").length, 0);
});

test("catalogue roll-ups and frontend traceability summary stay synchronized with row status", () => {
  for (const [label, document] of [
    ["canonical source", canonicalSource],
    ["catalogue mirror", catalogueMirror],
    ["frontend matrix", frontendMatrix]
  ]) {
    assert.match(document, /91 In progress/ , label + " must report 91 in-progress modules");
    assert.match(document, /0 Planned/ , label + " must report zero planned modules");
  }
  const totals = canonicalSource.split("## Catalog totals")[1]?.split("## Current foundation evidence")[0] ?? "";
  assert.ok(totals.includes("In-progress modules: 91 ("), "canonical source must list all 91 in-progress module IDs");
  assert.ok(totals.includes("Planned modules: 0 ("), "canonical source must list zero planned module IDs");
  assert.doesNotMatch(totals, /In-progress modules: 64|Planned modules: 27/);
});


const liveAcceptanceRows = await readTable(
  "../../../docs/frontend/91-module-live-acceptance-register.md",
  "## Per-module traceability",
  "## Required acceptance evidence for every module"
);

test("the live-acceptance register contains exactly one row for every canonical module", () => {
  assert.equal(liveAcceptanceRows.length, 91);
  assert.equal(new Set(liveAcceptanceRows.map(row => row[0])).size, 91);
  assert.deepEqual([...liveAcceptanceRows.map(row => row[0])].sort(), [...canonicalById.keys()].sort());
});

test("the live-acceptance register mirrors canonical identity, workstream, dependencies and roadmap status", () => {
  for (const [id, name, workstream, route, dependencyText, status, acceptance] of liveAcceptanceRows) {
    const canonical = canonicalById.get(id);
    assert.ok(canonical, "Unknown live-acceptance module " + id);
    assert.equal(name, canonical[2], id + " name");
    assert.equal(workstream, canonical[1], id + " workstream");
    assert.equal(status, canonical[4], id + " roadmap status");
    const dependencies = dependencyText === "—" || !dependencyText ? [] : dependencyText.split(",").map(value => value.trim()).sort();
    const canonicalDependencies = canonical[3] === "—" || !canonical[3] ? [] : canonical[3].split(",").map(value => value.trim()).sort();
    assert.deepEqual(dependencies, canonicalDependencies, id + " dependencies");
    assert.ok(route, id + " must identify its workspace route");
    assert.equal(route, getModuleWorkspaceRoute(workstream, id), id + " live acceptance route");
    assert.ok(acceptance.startsWith("Not verified"), id + " must remain evidence-gated");
  }
  assert.equal(liveAcceptanceRows.filter(row => row[5] === "In progress").length, 91);
  assert.equal(liveAcceptanceRows.filter(row => row[5] === "Planned").length, 0);
});

test("live acceptance cannot be inferred from roadmap progress or route registration", async () => {
  const register = await readFile(new URL("../../../docs/frontend/91-module-live-acceptance-register.md", import.meta.url), "utf8");
  const baseline = register.split("## Baseline")[1]?.split("## Per-module traceability")[0] ?? "";
  assert.ok(baseline.includes("Modules verified by this register: **0**"));
  assert.match(baseline, /A workspace route is a navigation destination only/);
  assert.ok(register.includes("Exact-head CI/security/governance results and post-merge main verification"));
});


test("module catalog integrity guard rejects duplicate, dangling and invalid records", async () => {
  const { inspectModuleCatalog } = await import("./module-catalog-integrity.mjs");
  const invalid = inspectModuleCatalog([
    { id: "ACA-001", dependencies: ["MISSING-001"], status: "Complete", acceptance: "" },
    { id: "ACA-001", dependencies: ["ACA-001"], status: "In progress", acceptance: "Accept." },
  ]);
  assert.equal(invalid.valid, false);
  assert.deepEqual(invalid.duplicateIds, ["ACA-001"]);
  assert.equal(invalid.danglingDependencies.length, 1);
  assert.deepEqual(invalid.selfDependencies, ["ACA-001"]);
  assert.equal(invalid.invalidStatuses.length, 1);
  assert.deepEqual(invalid.missingAcceptance, ["ACA-001"]);
});

test("frontend module catalog uses the canonical version and exposes dependency integrity", async () => {
  const source = await readFile(new URL("./ModuleCatalog.tsx", import.meta.url), "utf8");
  assert.ok(source.includes("inspectModuleCatalog(MODULE_CATALOG)"));
  assert.ok(source.includes("CATALOG v0.2.0"));
  assert.ok(source.includes("Dependency graph"));
});


test("module catalog integrity guard accepts a valid dependency graph and rejects missing identities", async () => {
  const { inspectModuleCatalog } = await import("./module-catalog-integrity.mjs");
  const valid = inspectModuleCatalog([
    { id: "PLT-001", dependencies: [], status: "In progress", acceptance: "Tenant boundary is enforced." },
    { id: "IAM-001", dependencies: ["PLT-001"], status: "Planned", acceptance: "Access is policy checked." },
  ]);
  assert.equal(valid.valid, true);
  assert.equal(valid.total, 2);
  assert.equal(valid.uniqueIds, 2);
  assert.equal(valid.dependencyCount, 1);

  const missingIdentity = inspectModuleCatalog([
    { id: "", dependencies: [], status: "In progress", acceptance: "Identity required." },
  ]);
  assert.equal(missingIdentity.valid, false);
  assert.equal(missingIdentity.uniqueIds, 0);
});
