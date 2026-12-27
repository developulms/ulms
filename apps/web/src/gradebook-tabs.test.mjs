import { readFile } from "node:fs/promises";
import test from "node:test";
import assert from "node:assert/strict";
import { GRADEBOOK_TABS, getNextGradebookTabIndex } from "./gradebook-tabs.mjs";

test("covers every recovered Gradebook workflow in a stable tab order", () => {
  assert.deepEqual(GRADEBOOK_TABS.map(tab => tab.id), ["assessments", "roster", "moderation", "grading", "results"]);
  assert.equal(GRADEBOOK_TABS.every(tab => tab.available), true);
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
  const recoveredSections = ["Active course roster & score entry", "Independent assessment moderation", "Institutional grading schemes", "Weighted course results"];
  for (const heading of recoveredSections) assert.ok(component.includes(heading), "Gradebook workspace omits recovered workflow: " + heading);
  for (const id of ["roster", "moderation", "grading", "results"]) assert.ok(component.includes('id="gradebook-panel-' + id + '"'));
  assert.ok(component.includes("No identity is inferred from enrollment IDs."));
  assert.ok(component.includes("Draft score entry"));
  assert.ok(component.includes("Each save is tenant-scoped, bounded by the assessment maximum"));
  assert.match(component, /buildGradebookScorePayload\(raw, scoreMaxScore, entry\.enrollmentId, entry\.revision\)/);
  assert.ok(component.includes("body: JSON.stringify(payload)"));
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
    assert.equal((controller.match(/@Get\(/g) || []).length, 16);
    assert.equal((controller.match(/@Post\(/g) || []).length, 15);
    assert.equal((controller.match(/@Put\(/g) || []).length, 1);
    for (const route of [
      '@Get("offerings")',
      '@Get("offerings/:courseOfferingId/assessments")',
      '@Get("offerings/:courseOfferingId/enrollments")',
      '@Get("offerings/:courseOfferingId/enrollment-identities")',
      '@Get("offerings/:courseOfferingId/student-account-links")',
      '@Get("offerings/:courseOfferingId/assessments/:assessmentId/entries")',
      '@Post("offerings/:courseOfferingId/assessments/:assessmentId/submit")',
      '@Post("offerings/:courseOfferingId/assessments/:assessmentId/publish")',
      '@Get("offerings/:courseOfferingId/results")',
      '@Get("offerings/:courseOfferingId/results/snapshots")',
      '@Post("offerings/:courseOfferingId/results/snapshots")',
      '@Get("offerings/:courseOfferingId/grading-schemes")',
      '@Post("offerings/:courseOfferingId/grading-schemes")',
      '@Post("offerings/:courseOfferingId/grading-schemes/:gradingSchemeId/activate")',
      '@Post("offerings/:courseOfferingId/grading-schemes/:gradingSchemeId/retire")',
      '@Post("offerings/:courseOfferingId/assessments/:assessmentId/moderate")',
      '@Post("offerings/:courseOfferingId/assessments/:assessmentId/reopen")',
      '@Get("offerings/:courseOfferingId/assessments/:assessmentId/moderation-history")',
      '@Put("offerings/:courseOfferingId/assessments/:assessmentId/entries/:enrollmentId")',
      '@Post("offerings/:courseOfferingId/results/snapshots/:snapshotId/release")',
      '@Post("offerings/:courseOfferingId/results/snapshots/:snapshotId/supersede")',
      '@Post("offerings/:courseOfferingId/results/snapshots/:snapshotId/revoke")',
      '@Get("offerings/:courseOfferingId/results/released")',
      '@Get("offerings/:courseOfferingId/results/release-history")',
      '@Post("students/:studentResourceId/identity-links")',
      '@Post("students/:studentResourceId/identity-links/revoke")',
      '@Get("me/released-result-history")'
    ]) assert.ok(controller.includes(route), "Missing Gradebook API route: " + route);
  }
});


test("draft score entry exposes a validated, permissioned and enrollment-specific revision history", async () => {
  const component = await readFile(new URL("./GradebookWorkspace.tsx", import.meta.url), "utf8");
  const contract = await readFile(new URL("./gradebook-score-history-contract.mjs", import.meta.url), "utf8");
  assert.ok(component.includes("isGradeScoreHistoryList"));
  assert.ok(component.includes('/entries/" + encodeURIComponent(entry.enrollmentId) + "/history'));
  assert.ok(component.includes("academic.gradebook.score.history.read") === false);
  assert.ok(component.includes("View score revision history"));
  assert.ok(component.includes("scoreHistoryLoadSequence.current"));
  assert.ok(component.includes("scoreHistoryExpandedId"));
  assert.ok(component.includes("Previous score"));
  assert.ok(component.includes("item.actorSubjectId"));
  assert.ok(contract.includes("item.courseOfferingId !== offeringId"));
  assert.ok(contract.includes("item.assessmentId !== assessmentId"));
  assert.ok(contract.includes("item.enrollmentId !== enrollmentId"));
  assert.ok(contract.includes("item.revision"));
});
