import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Academic Structure renders the API-backed Program and Curriculum workspace", async () => {
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  const source = await readFile(new URL("./ProgramCurriculumWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(app.includes('import ProgramCurriculumWorkspace from "./ProgramCurriculumWorkspace"'));
  assert.ok(app.includes('view==="academicStructure"?<ProgramCurriculumWorkspace'));
  assert.ok(source.includes('"/academic/programs?status=all&limit=100"'));
  assert.ok(source.includes('"/academic/courses?status=all&limit=100"'));
  assert.ok(source.includes('"/academic/calendars?limit=100"'));
  assert.ok(source.includes('"/academic/organizations?status=active"'));
  assert.ok(source.includes("Program & curriculum management"));
});

test("programme and curriculum UI exposes governed lifecycle actions and optimistic updates", async () => {
  const source = await readFile(new URL("./ProgramCurriculumWorkspace.tsx", import.meta.url), "utf8");
  for (const fragment of [
    'method: programEditing ? "PATCH" : "POST"',
    '"/activate"',
    '"/archive"',
    '"/curricula"',
    'method: curriculumEditing ? "PATCH" : "POST"',
    '"/publish"',
    '"/retire"',
    "expectedUpdatedAt: programEditing.updatedAt",
    "expectedUpdatedAt: curriculumEditing.updatedAt",
    "Published versions are immutable",
    "reasoned audit history"
  ]) assert.ok(source.includes(fragment), "Program & Curriculum workspace is missing " + fragment);
});

test("the workspace does not claim prerequisites, admissions, degree audit or transcripts are operational", async () => {
  const source = await readFile(new URL("./ProgramCurriculumWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes("does not simulate student admissions, enrollment eligibility, prerequisites, timetable allocation or degree audit"));
  assert.ok(source.includes("no simulated academic data was used") === false);
});
