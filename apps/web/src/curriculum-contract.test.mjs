import test from "node:test";
import assert from "node:assert/strict";
import { isCurriculumList } from "./curriculum-contract.mjs";

const valid = {
  programId: "PROGRAM-1",
  items: [{
    _id: "curriculum-1", programId: "PROGRAM-1", version: 1, title: "Bachelor Curriculum",
    effectiveFrom: "2028-02-29", effectiveTo: "2030-06-30",
    requirements: [{ courseId: "course-1", requirementType: "required", credits: 3 }],
    status: "draft", createdAt: "2026-12-13T00:00:00.000Z", updatedAt: "2026-12-13T00:00:00.000Z"
  }]
};

test("accepts real leap days in curriculum API records", () => {
  assert.equal(isCurriculumList(valid, "PROGRAM-1"), true);
});

test("rejects impossible dates even when the JavaScript date parser normalizes them", () => {
  for (const date of ["2028-02-30", "2027-02-29", "2028-04-31", "2028-13-01"]) {
    assert.equal(isCurriculumList({ ...valid, items: [{ ...valid.items[0], effectiveFrom: date }] }, "PROGRAM-1"), false, date);
    assert.equal(isCurriculumList({ ...valid, items: [{ ...valid.items[0], effectiveTo: date }] }, "PROGRAM-1"), false, date);
  }
});
