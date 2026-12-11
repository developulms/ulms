import test from "node:test";
import assert from "node:assert/strict";
import { filterGradebookAssessments } from "./gradebook-register-filter.mjs";

const assessments = [
  { _id: "a-1", name: "Midterm examination", description: "Written assessment", status: "draft" },
  { _id: "a-2", name: "Final examination", description: "Comprehensive exam", status: "open" },
  { _id: "a-3", name: "Laboratory portfolio", description: "Practical work", status: "approved" },
  { _id: "a-4", name: "Research presentation", description: "Oral defense", status: "rejected" }
];

test("blank search returns the full register in source order", () => {
  assert.deepEqual(filterGradebookAssessments(assessments), assessments);
  assert.deepEqual(filterGradebookAssessments(assessments, "  "), assessments);
});
test("search is case-insensitive across assessment IDs, names and descriptions", () => {
  assert.deepEqual(filterGradebookAssessments(assessments, "FINAL").map(x => x._id), ["a-2"]);
  assert.deepEqual(filterGradebookAssessments(assessments, "written").map(x => x._id), ["a-1"]);
  assert.deepEqual(filterGradebookAssessments(assessments, "A-3").map(x => x._id), ["a-3"]);
});
test("status filtering and combined search preserve exact lifecycle states", () => {
  assert.deepEqual(filterGradebookAssessments(assessments, "", "approved").map(x => x._id), ["a-3"]);
  assert.deepEqual(filterGradebookAssessments(assessments, "exam", "open").map(x => x._id), ["a-2"]);
  assert.deepEqual(filterGradebookAssessments(assessments, "", "draft").map(x => x._id), ["a-1"]);
});
test("unknown statuses safely fall back to all and no-match queries return empty", () => {
  assert.deepEqual(filterGradebookAssessments(assessments, "", "unknown"), assessments);
  assert.deepEqual(filterGradebookAssessments(assessments, "missing"), []);
});
test("filtering never mutates assessment records or source order", () => {
  const before = JSON.stringify(assessments);
  filterGradebookAssessments(assessments, "exam", "open");
  assert.equal(JSON.stringify(assessments), before);
});
