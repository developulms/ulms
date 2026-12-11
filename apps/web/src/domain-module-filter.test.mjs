import test from "node:test";
import assert from "node:assert/strict";
import { filterDomainModules } from "./domain-module-filter.mjs";

const modules = [
  { id: "ACA-001", name: "Academic calendar and term management", workstream: "Academic administration", acceptance: "Publish versioned academic years and terms.", dependencies: ["PLT-005"], status: "In progress" },
  { id: "ACA-002", name: "Faculty, school and department management", workstream: "Academic administration", acceptance: "Maintain validated organizational hierarchy.", dependencies: ["PLT-005"], status: "Planned" },
  { id: "FIN-001", name: "Fee assessment", workstream: "Finance and payments", acceptance: "Calculate approved tuition fees.", dependencies: ["STU-001"], status: "Planned" }
];

test("empty and whitespace searches preserve catalogue order", () => {
  assert.deepEqual(filterDomainModules(modules), modules);
  assert.deepEqual(filterDomainModules(modules, "   "), modules);
});
test("search covers identifiers, names, workstreams, acceptance and dependencies", () => {
  assert.deepEqual(filterDomainModules(modules, " aca-001 ").map(x => x.id), ["ACA-001"]);
  assert.deepEqual(filterDomainModules(modules, "FINANCE AND PAYMENTS").map(x => x.id), ["FIN-001"]);
  assert.deepEqual(filterDomainModules(modules, "validated organizational").map(x => x.id), ["ACA-002"]);
  assert.deepEqual(filterDomainModules(modules, "PLT-005").map(x => x.id), ["ACA-001", "ACA-002"]);
});
test("status filters distinguish in-progress and planned modules", () => {
  assert.deepEqual(filterDomainModules(modules, "", "In progress").map(x => x.id), ["ACA-001"]);
  assert.deepEqual(filterDomainModules(modules, "", "Planned").map(x => x.id), ["ACA-002", "FIN-001"]);
});
test("search and status filters compose without mutating source records", () => {
  const before = JSON.stringify(modules);
  assert.deepEqual(filterDomainModules(modules, "academic", "Planned").map(x => x.id), ["ACA-002"]);
  assert.deepEqual(filterDomainModules(modules, "not-found"), []);
  assert.equal(JSON.stringify(modules), before);
});
