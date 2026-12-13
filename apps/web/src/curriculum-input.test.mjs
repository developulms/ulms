import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildCurriculumDraftPayload } from "./curriculum-input.mjs";

const courses = [
  { _id: "course-1", credits: 3, status: "active" },
  { _id: "course-2", credits: 4.5, status: "active" },
  { _id: "course-3", credits: 2, status: "archived" }
];
const valid = {
  title: "  Bachelor Curriculum  ", description: "  Approved study plan  ",
  effectiveFrom: "2026-09-01", effectiveTo: "2029-06-30",
  requirements: [
    { courseId: "course-1", requirementType: "required" },
    { courseId: "course-2", requirementType: "elective", groupCode: " group-a " }
  ]
};

test("normalizes a valid curriculum draft and derives credits from active courses", () => {
  assert.deepEqual(buildCurriculumDraftPayload(valid, courses), {
    title: "Bachelor Curriculum", description: "Approved study plan",
    effectiveFrom: "2026-09-01", effectiveTo: "2029-06-30",
    requirements: [
      { courseId: "course-1", requirementType: "required", credits: 3 },
      { courseId: "course-2", requirementType: "elective", credits: 4.5, groupCode: "GROUP-A" }
    ]
  });
});

test("rejects malformed or impossible dates and reversed effective windows", () => {
  for (const patch of [
    { effectiveFrom: "2026-02-31" },
    { effectiveFrom: "2026-2-01" },
    { effectiveTo: "2026-02-31" },
    { effectiveTo: "2026-08-31" }
  ]) assert.throws(() => buildCurriculumDraftPayload({ ...valid, ...patch }, courses), { message: "CURRICULUM_DATE_RANGE_INVALID" });
});

test("rejects invalid title and oversized description", () => {
  assert.throws(() => buildCurriculumDraftPayload({ ...valid, title: " " }, courses), { message: "CURRICULUM_TITLE_INVALID" });
  assert.throws(() => buildCurriculumDraftPayload({ ...valid, title: "x".repeat(161) }, courses), { message: "CURRICULUM_TITLE_INVALID" });
  assert.throws(() => buildCurriculumDraftPayload({ ...valid, description: "x".repeat(2001) }, courses), { message: "CURRICULUM_DESCRIPTION_INVALID" });
});

test("rejects missing, archived, duplicate and invalid course requirements", () => {
  for (const requirements of [
    [],
    [{ courseId: "missing", requirementType: "required" }],
    [{ courseId: "course-3", requirementType: "required" }],
    [{ courseId: "course-1", requirementType: "required" }, { courseId: "course-1", requirementType: "elective", groupCode: "A1" }],
    [{ courseId: "course-1", requirementType: "unknown" }]
  ]) assert.throws(() => buildCurriculumDraftPayload({ ...valid, requirements }, courses));
});

test("requires valid elective groups and enforces the 500 requirement limit", () => {
  assert.throws(() => buildCurriculumDraftPayload({ ...valid, requirements: [{ courseId: "course-2", requirementType: "elective", groupCode: "x" }] }, courses), { message: "CURRICULUM_ELECTIVE_GROUP_INVALID" });
  assert.throws(() => buildCurriculumDraftPayload({ ...valid, requirements: Array.from({ length: 501 }, () => ({ courseId: "course-1", requirementType: "required" })) }, courses), { message: "CURRICULUM_REQUIREMENTS_INVALID" });
});

test("curriculum workspace validates and normalizes before every draft mutation", async () => {
  const source = await readFile(new URL("./CurriculumWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('import { buildCurriculumDraftPayload } from "./curriculum-input.mjs"'));
  assert.match(source, /buildCurriculumDraftPayload\(/);
  assert.match(source, /body:\s*JSON\.stringify\(editing\s*\?\s*\{\s*\.\.\.body,\s*expectedUpdatedAt/);
});
