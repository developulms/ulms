import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("student released-results workspace invalidates outstanding reads on unmount", async () => {
  const source = await readFile(new URL("./StudentReleasedResultsWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /import \{ useEffect, useMemo, useRef, useState \} from "react"/);
  assert.match(source, /useEffect\(\(\) => \(\) => \{/);
  assert.match(source, /loadSequence\.current \+= 1;/);
  assert.match(source, /requestInFlight\.current = false;/);
  assert.match(source, /if \(sequence !== loadSequence\.current\) return;/);
  assert.match(source, /if \(sequence === loadSequence\.current\) \{/);
});


test("student CSV export defers object URL revocation until after the browser consumes the download", async () => {
  const source = await readFile(new URL("./StudentReleasedResultsWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /window\.setTimeout\(\(\) => URL\.revokeObjectURL\(url\), 0\)/);
  assert.doesNotMatch(source, /anchor\.remove\(\);\s*URL\.revokeObjectURL\(url\);/);
});

test("student portal mounts course registration exactly once beside released results", async () => {
  const [results, app] = await Promise.all([
    readFile(new URL("./StudentReleasedResultsWorkspace.tsx", import.meta.url), "utf8"),
    readFile(new URL("./App.tsx", import.meta.url), "utf8")
  ]);
  assert.doesNotMatch(results, /StudentCourseRegistrationWorkspace/);
  const portal = app.match(/view==="studentPortal"\?<>[\s\S]*?<\/>s*:/)?.[0] ?? "";
  assert.match(portal, /<StudentReleasedResultsWorkspace/);
  assert.match(portal, /<StudentEnrollmentWorkspace/);
  assert.equal((portal.match(/<StudentEnrollmentWorkspace/g) ?? []).length, 1);
});


test("student service shortcuts disclose pending student-domain APIs instead of implying operational workflows", async () => {
  const component = await readFile(new URL("./StudentReleasedResultsWorkspace.tsx", import.meta.url), "utf8");
  assert.match(component, /A destination link does not mean its student workflow is operational/);
  for (const label of [
    "Student learning API pending",
    "Student submission and feedback API pending",
    "Transcript and progression API pending",
    "Student finance API pending",
    "Library services API pending",
    "Student communications API pending"
  ]) {
    assert.ok(component.includes(label), "missing capability disclosure: " + label);
  }
  assert.equal((component.match(/className="faculty-capability"/g) ?? []).length, 6);
});


test("student assessment shortcut cannot open the staff Gradebook while student submission APIs are pending", async () => {
  const component = await readFile(new URL("./StudentReleasedResultsWorkspace.tsx", import.meta.url), "utf8");
  const assessmentShortcut = component.match(/<button[^>]*disabled[^>]*aria-label="Assessments unavailable: student submission and feedback API pending"[\\s\\S]*?<\\/button>/)?.[0] ?? "";
  assert.ok(assessmentShortcut, "student assessment destination must remain visibly unavailable until its own workflow is integrated");
  assert.doesNotMatch(assessmentShortcut, /onClick=|onNavigate\\("assessment"\\)/);
  assert.doesNotMatch(assessmentShortcut, /aria-hidden="true">→/);
});
