import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { isGradeBand, isGradingScheme, isGradingSchemeList, isGradingSchemeLifecycleResult } from "./gradebook-schemes-contract.mjs";

const offering = "offering-2026-a";
const bands = [
  { grade: "F", minimumPercentage: 0, gradePoint: 0 },
  { grade: "C", minimumPercentage: 50, gradePoint: 2 },
  { grade: "A", minimumPercentage: 80, gradePoint: 4 }
];
const scheme = {
  gradingSchemeId: "scheme-1", courseOfferingId: offering, version: 1,
  name: "Undergraduate scale", bands, status: "draft",
  createdAt: "2026-12-12T10:00:00.000Z", updatedAt: "2026-12-12T10:00:00.000Z"
};

test("accepts bounded grade bands and immutable scheme response shapes", () => {
  assert.equal(isGradeBand(bands[0]), true);
  assert.equal(isGradingScheme(scheme, offering), true);
  assert.equal(isGradingSchemeList({ items: [scheme], limit: 100 }, offering), true);
});

test("rejects malformed, unordered, duplicate and cross-offering scheme data", () => {
  assert.equal(isGradeBand({ ...bands[0], unexpected: true }), false);
  assert.equal(isGradingScheme({ ...scheme, courseOfferingId: "other" }, offering), false);
  assert.equal(isGradingScheme({ ...scheme, bands: [{ ...bands[0], minimumPercentage: 1 }, bands[1]] }, offering), false);
  assert.equal(isGradingScheme({ ...scheme, bands: [bands[0], bands[1], { ...bands[2], grade: "C" }] }, offering), false);
  assert.equal(isGradingSchemeList({ items: [scheme, { ...scheme, gradingSchemeId: "scheme-2" }], limit: 100 }, offering), false);
  assert.equal(isGradingSchemeList({ items: [{ ...scheme, status: "active" }, { ...scheme, gradingSchemeId: "scheme-2", version: 2, status: "active" }], limit: 100 }, offering), false);
});

test("Gradebook renders the connected version registry and protects offering-switch state", async () => {
  const component = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(component.includes("loadGradingSchemes"));
  assert.ok(component.includes("createGradingScheme"));
  assert.ok(component.includes("changeGradingSchemeStatus"));
  const createStart = component.indexOf("async function createGradingScheme");
  const createEnd = component.indexOf("async function changeGradingSchemeStatus", createStart);
  const createFlow = component.slice(createStart, createEnd);
  assert.match(createFlow, /const refreshed = await loadGradingSchemes\(targetOffering\)/);
  assert.match(createFlow, /created, but the scheme register could not be refreshed/);
  assert.ok(createFlow.indexOf("await loadGradingSchemes(targetOffering)") < createFlow.indexOf("setSchemesMessage(refreshed"));
  assert.match(createFlow, /setSchemesMessage\(refreshed\s*\?/);
  assert.ok(component.includes("/grading-schemes"));
  assert.ok(component.includes("Only one version can be active per course offering."));
  assert.ok(component.includes("schemesLoadSequence.current += 1"));
  assert.ok(component.includes("setGradingSchemes([])"));
  assert.ok(component.includes("No institutional default is seeded."));
  assert.ok(component.includes("retired versions cannot be edited or reactivated"));
});


test("grading-scheme lifecycle responses confirm exact offering, scheme, state and timestamp", () => {
  const activated = { gradingSchemeId: "scheme-1", courseOfferingId: offering, status: "active", activatedAt: "2026-12-14T00:00:00.000Z" };
  const retired = { gradingSchemeId: "scheme-1", courseOfferingId: offering, status: "retired", retiredAt: "2026-12-14T00:00:00.000Z" };
  assert.equal(isGradingSchemeLifecycleResult(activated, offering, "scheme-1", "active"), true);
  assert.equal(isGradingSchemeLifecycleResult(retired, offering, "scheme-1", "retired"), true);
  assert.equal(isGradingSchemeLifecycleResult(activated, "other", "scheme-1", "active"), false);
  assert.equal(isGradingSchemeLifecycleResult(activated, offering, "other", "active"), false);
  assert.equal(isGradingSchemeLifecycleResult(activated, offering, "scheme-1", "retired"), false);
  assert.equal(isGradingSchemeLifecycleResult({ ...activated, extra: true }, offering, "scheme-1", "active"), false);
  assert.equal(isGradingSchemeLifecycleResult({ ...retired, retiredAt: "invalid" }, offering, "scheme-1", "retired"), false);
  assert.equal(isGradingSchemeLifecycleResult(null, offering, "scheme-1", "active"), false);
});

test("grading-scheme lifecycle mutation validates the authoritative response before refreshing", async () => {
  const source = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  const start = source.indexOf("async function changeGradingSchemeStatus");
  const end = source.indexOf("async function loadResultSnapshots", start);
  const action = source.slice(start, end);
  assert.match(action, /const changed: unknown = await request<unknown>/);
  assert.match(action, /isGradingSchemeLifecycleResult\(changed, targetOffering, scheme\.gradingSchemeId, expectedStatus\)/);
  assert.ok(action.indexOf("isGradingSchemeLifecycleResult") < action.indexOf("loadGradingSchemes(targetOffering)"));
});
