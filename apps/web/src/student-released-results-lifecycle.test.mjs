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


test("student service shortcuts disclose pending APIs while connecting assignment learning", async () => {
  const component = await readFile(new URL("./StudentReleasedResultsWorkspace.tsx", import.meta.url), "utf8");
  assert.match(component, /My learning and assessments open your assignment and feedback workspace/);
  for (const label of [
    "Transcript and progression API pending",
    "Student finance API pending",
    "Library services API pending",
    "Student communications API pending"
  ]) assert.ok(component.includes(label), "missing capability disclosure: " + label);
  assert.equal((component.match(/className="faculty-capability"/g) ?? []).length, 4);
  assert.match(component, /href="\?workspace=learning" aria-label="Open My learning"/);
  assert.match(component, /href="\?workspace=learning" aria-label="Open assessments"/);
});

test("student assessment shortcut opens the student assignment workflow, never the staff Gradebook", async () => {
  const component = await readFile(new URL("./StudentReleasedResultsWorkspace.tsx", import.meta.url), "utf8");
  const shortcuts = [...component.matchAll(/<a\b[\s\S]*?className="workspace-shortcut"[\s\S]*?<\/a>/g)].map(match => match[0]);
  assert.equal(shortcuts.length, 2, "My learning and Assessments must both reach the student assignment workflow");
  assert.ok(shortcuts.every(shortcut => shortcut.includes('href="?workspace=learning"')));
  assert.doesNotMatch(shortcuts.join("\\n"), /gradebook|onNavigate\("assessment"\)/i);
});

test("student service shortcuts keep all destinations visible and disable only unimplemented domains", async () => {
  const component = await readFile(new URL("./StudentReleasedResultsWorkspace.tsx", import.meta.url), "utf8");
  const links = [...component.matchAll(/<a\b[\s\S]*?className="workspace-shortcut"[\s\S]*?<\/a>/g)].map(match => match[0]);
  const pending = [...component.matchAll(/<button\b[\s\S]*?className="workspace-shortcut"[\s\S]*?<\/button>/g)].map(match => match[0]);
  assert.equal(links.length + pending.length, 6, "all six student service destinations must remain visible");
  assert.equal(links.length, 2, "learning and assessment must be operational shortcuts");
  assert.equal(pending.length, 4, "only unimplemented student domains remain disabled");
  assert.equal(pending.filter(shortcut => /\sdisabled(?:\\s|>)/.test(shortcut)).length, 4);
  assert.ok(pending.every(shortcut => !/onClick=|onNavigate\(/.test(shortcut)));
  for (const label of ["Transcript and progression API pending", "Student finance API pending", "Library services API pending", "Student communications API pending"]) {
    assert.ok(pending.some(shortcut => shortcut.toLocaleLowerCase().includes(label.toLocaleLowerCase())), label + " must remain disclosed");
  }
});

