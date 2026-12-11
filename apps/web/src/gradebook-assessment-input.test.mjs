import test from "node:test";
import assert from "node:assert/strict";
import { buildGradeAssessmentPayload } from "./gradebook-assessment-input.mjs";

test("normalizes a valid assessment draft and omits optional blank fields", () => {
  assert.deepEqual(buildGradeAssessmentPayload({
    name: "  Final examination  ", description: "  ", maxScore: "100", weight: "40", dueAt: ""
  }, 40), {
    name: "Final examination", maxScore: 100, weightPercentage: 40
  });
});

test("normalizes optional description and date to an ISO timestamp", () => {
  const payload = buildGradeAssessmentPayload({
    name: "Quiz", description: " Weekly quiz ", maxScore: "20.5", weight: "10",
    dueAt: "2026-12-20T12:30:00.000Z"
  }, 10);
  assert.deepEqual(payload, {
    name: "Quiz", description: "Weekly quiz", maxScore: 20.5, weightPercentage: 10,
    dueAt: "2026-12-20T12:30:00.000Z"
  });
});

test("rejects blank or overlong names and descriptions", () => {
  for (const input of [
    { name: " ", maxScore: "10", weight: "1" },
    { name: "x".repeat(161), maxScore: "10", weight: "1" },
    { name: "Quiz", description: "x".repeat(2001), maxScore: "10", weight: "1" }
  ]) assert.throws(() => buildGradeAssessmentPayload(input), /ASSESSMENT_/);
});

test("rejects non-finite, zero or negative maximum scores", () => {
  for (const maxScore of ["", "abc", "Infinity", "0", "-1"]) {
    assert.throws(() => buildGradeAssessmentPayload({ name: "Quiz", maxScore, weight: "1" }), /ASSESSMENT_MAX_SCORE_INVALID/);
  }
});

test("rejects blank, zero, negative, non-finite and over-budget assessment weights", () => {
  for (const weight of ["", "0", "-1", "abc", "Infinity", "101"]) {
    assert.throws(() => buildGradeAssessmentPayload({ name: "Quiz", maxScore: "10", weight }), /ASSESSMENT_WEIGHT_INVALID/);
  }
  assert.throws(() => buildGradeAssessmentPayload({ name: "Quiz", maxScore: "10", weight: "20" }, 10), /ASSESSMENT_WEIGHT_INVALID/);
  assert.throws(() => buildGradeAssessmentPayload({ name: "Quiz", maxScore: "10", weight: "1" }, 0), /ASSESSMENT_WEIGHT_INVALID/);
});

test("rejects invalid due dates instead of sending malformed timestamps", () => {
  assert.throws(() => buildGradeAssessmentPayload({
    name: "Quiz", maxScore: "10", weight: "1", dueAt: "not-a-date"
  }), /ASSESSMENT_DUE_DATE_INVALID/);
});

test("rejects calendar dates and clock times that JavaScript would otherwise normalize", () => {
  for (const dueAt of [
    "2026-02-29T12:00",
    "2026-02-31T12:00",
    "2026-13-01T12:00",
    "2026-12-01T24:00",
    "2026-12-01T12:60",
    "2026-12-01T12:00+14:30",
    "2026-12-01"
  ]) {
    assert.throws(() => buildGradeAssessmentPayload({
      name: "Quiz", maxScore: "10", weight: "1", dueAt
    }), /ASSESSMENT_DUE_DATE_INVALID/, dueAt);
  }
});

test("accepts a valid leap day and valid local date-time from datetime-local", () => {
  const payload = buildGradeAssessmentPayload({
    name: "Quiz", maxScore: "10", weight: "1", dueAt: "2028-02-29T12:30"
  });
  assert.equal(typeof payload.dueAt, "string");
  assert.equal(Number.isFinite(Date.parse(payload.dueAt)), true);
});
