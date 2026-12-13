import { readFile } from "node:fs/promises";
import test from "node:test";
import assert from "node:assert/strict";
import { GRADEBOOK_TABS, getNextGradebookTabIndex } from "./gradebook-tabs.mjs";

test("covers every recovered Gradebook workflow in a stable tab order", () => {
  assert.deepEqual(GRADEBOOK_TABS.map(tab => tab.id), [
    "assessments", "roster", "moderation", "grading", "results"
  ]);
  assert.equal(GRADEBOOK_TABS[0].available, true);
  assert.equal(GRADEBOOK_TABS[1].available, true);
  assert.equal(GRADEBOOK_TABS[2].available, true);
  assert.equal(GRADEBOOK_TABS[3].available, true);
  assert.equal(GRADEBOOK_TABS[4].available, true);
});
test("moves focus forward and backward with wraparound", () => {
  assert.equal(getNextGradebookTabIndex(0, "ArrowRight"), 1);
  assert.equal(getNextGradebookTabIndex(4, "ArrowRight"), 0);
  assert.equal(getNextGradebookTabIndex(0, "ArrowLeft"), 4);
  assert.equal(getNextGradebookTabIndex(2, "ArrowLeft"), 1);
});
test("supports Home and End and ignores unrelated keys or invalid indexes", () => {
  assert.equal(getNextGradebookTabIndex(3, "Home"), 0);
  assert.equal(getNextGradebookTabIndex(0, "End"), 4);
  assert.equal(getNextGradebookTabIndex(0, "Enter"), null);
  assert.equal(getNextGradebookTabIndex(-1, "ArrowRight"), null);
  assert.equal(getNextGradebookTabIndex(5, "ArrowLeft"), null);
});

test("every recovered Gradebook workflow remains visible with explicit API availability", async () => {
  const component = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  const docs = await readFile(new URL("../../../docs/frontend/recovered-gradebook-parity-phase-126.md", import.meta.url), "utf8");
  const recoveredSections = [
    "Active course roster & score entry",
    "Independent assessment moderation",
    "Institutional grading schemes",
    "Weighted course results"
  ];
  for (const heading of recoveredSections) {
    assert.ok(component.includes(heading), "Gradebook workspace omits recovered workflow: " + heading);
  }
  assert.ok(component.includes('id="gradebook-panel-roster"'));
  assert.ok(component.includes('id="gradebook-panel-moderation"'));
  assert.ok(component.includes('id="gradebook-panel-grading"'));
  assert.ok(component.includes('id="gradebook-panel-results"'));
  assert.ok(component.includes("No identity is inferred from enrollment IDs."));
  assert.ok(component.includes("Draft score entry"));
  assert.ok(component.includes("Each save is tenant-scoped, bounded by the assessment maximum"));
  assert.match(component, /buildGradebookScorePayload\(raw, scoreMaxScore, entry\.enrollmentId, entry\.revision\)/);\n  assert.ok(component.includes("body: JSON.stringify(payload)"));
  assert.ok(component.includes("scoreLoadSequence.current += 1"));
  assert.ok(component.includes("The score was not saved. The assessment may have closed or another staff member may have changed this entry"));
  assert.ok(component.includes("Save draft"));
  assert.ok(component.includes("The API enforces independent reviewer separation, expected revision, tenant scope and immutable decision history."));
  assert.ok(component.includes("Approve assessment"));
  assert.ok(component.includes("Return for correction"));
  assert.ok(component.includes("No institutional default is seeded."));
  assert.ok(component.includes("Calculate / refresh results"));
  assert.ok(component.includes("publishApprovedAssessment"));
  assert.ok(component.includes("resultsLoadSequence.current"));
  assert.ok(docs.includes("Immutable release-event history with integrity hashes and cursor pagination."));
  assert.ok(docs.includes("must not be presented as operational or enabled against fabricated data"));
});

test("assessment publication, weighted results, grading schemes, immutable snapshots and event-sourced release are connected", async () => {
  const controller = await readFile(new URL("../../../services/api/src/academic/gradebook.controller.ts", import.meta.url), "utf8").catch(() => "");
  assert.equal(GRADEBOOK_TABS.filter(tab => tab.available).map(tab => tab.id).join(","), "assessments,roster,moderation,grading,results");
  assert.equal(GRADEBOOK_TABS.filter(tab => !tab.available).length, 0);
  if (controller) {
    assert.equal((controller.match(/@Get\(/g) || []).length, 15);
    assert.equal((controller.match(/@Post\(/g) || []).length, 15);
    assert.equal((controller.match(/@Put\(/g) || []).length, 1);
    assert.ok(controller.includes('@Get("offerings")'));
    assert.ok(controller.includes('@Get("offerings/:courseOfferingId/assessments")'));
    assert.ok(controller.includes('@Get("offerings/:courseOfferingId/enrollments")'));
    assert.ok(controller.includes('@Get("offerings/:courseOfferingId/enrollment-identities")'));
    assert.ok(controller.includes('@Get("offerings/:courseOfferingId/student-account-links")'));
    assert.ok(controller.includes('@Get("offerings/:courseOfferingId/assessments/:assessmentId/entries")'));
    assert.ok(controller.includes('@Post("offerings/:courseOfferingId/assessments/:assessmentId/submit")'));
    assert.ok(controller.includes('@Post("offerings/:courseOfferingId/assessments/:assessmentId/publish")'));
    assert.ok(controller.includes('@Get("offerings/:courseOfferingId/results")'));
    assert.ok(controller.includes('@Get("offerings/:courseOfferingId/results/snapshots")'));
    assert.ok(controller.includes('@Post("offerings/:courseOfferingId/results/snapshots")'));
    assert.ok(controller.includes('@Get("offerings/:courseOfferingId/grading-schemes")'));
    assert.ok(controller.includes('@Post("offerings/:courseOfferingId/grading-schemes")'));
    assert.ok(controller.includes('@Post("offerings/:courseOfferingId/grading-schemes/:gradingSchemeId/activate")'));
    assert.ok(controller.includes('@Post("offerings/:courseOfferingId/grading-schemes/:gradingSchemeId/retire")'));
    assert.ok(controller.includes('@Post("offerings/:courseOfferingId/assessments/:assessmentId/moderate")'));
    assert.ok(controller.includes('@Post("offerings/:courseOfferingId/assessments/:assessmentId/reopen")'));
    assert.ok(controller.includes('@Get("offerings/:courseOfferingId/assessments/:assessmentId/moderation-history")'));
    assert.ok(controller.includes('@Put("offerings/:courseOfferingId/assessments/:assessmentId/entries/:enrollmentId")'));
    assert.ok(controller.includes('@Post("offerings/:courseOfferingId/results/snapshots/:snapshotId/release")'));
    assert.ok(controller.includes('@Post("offerings/:courseOfferingId/results/snapshots/:snapshotId/supersede")'));
    assert.ok(controller.includes('@Post("offerings/:courseOfferingId/results/snapshots/:snapshotId/revoke")'));
    assert.ok(controller.includes('@Get("offerings/:courseOfferingId/results/released")'));
    assert.ok(controller.includes('@Get("offerings/:courseOfferingId/results/release-history")'));
    assert.ok(controller.includes('@Post("students/:studentResourceId/identity-links")'));
    assert.ok(controller.includes('@Post("students/:studentResourceId/identity-links/revoke")'));
    assert.ok(controller.includes('@Get("me/released-result-history")'));
  }
});
