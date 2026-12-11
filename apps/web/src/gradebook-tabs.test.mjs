import test from "node:test";
import assert from "node:assert/strict";
import { GRADEBOOK_TABS, getNextGradebookTabIndex } from "./gradebook-tabs.mjs";

test("covers every recovered Gradebook workflow in a stable tab order", () => {
  assert.deepEqual(GRADEBOOK_TABS.map(tab => tab.id), [
    "assessments", "roster", "moderation", "grading", "results"
  ]);
  assert.equal(GRADEBOOK_TABS[0].available, true);
  assert.equal(GRADEBOOK_TABS.slice(1).every(tab => tab.available === false), true);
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
