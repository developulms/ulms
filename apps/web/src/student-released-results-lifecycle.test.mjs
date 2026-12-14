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
  const portalStart = app.indexOf('view==="studentPortal"?');
  const portalEnd = app.indexOf('view==="facultyPortal"?', portalStart);
  assert.ok(portalStart >= 0 && portalEnd > portalStart, "student portal route must exist");
  const portal = app.slice(portalStart, portalEnd);
  assert.match(portal, /<StudentReleasedResultsWorkspace/);
  assert.match(portal, /<StudentEnrollmentWorkspace/);
  assert.equal((portal.match(/<StudentEnrollmentWorkspace/g) ?? []).length, 1);
});

test("student service navigation exposes all eight destinations and their truthful readiness", async () => {
  const [component, data] = await Promise.all([
    readFile(new URL("./StudentPortalNavigation.tsx", import.meta.url), "utf8"),
    readFile(new URL("./student-portal-navigation.mjs", import.meta.url), "utf8")
  ]);
  for (const label of ["My learning", "Assessments & grades", "Academic records", "Timetable & attendance", "Student finance", "Library services", "Notices & messages", "Student support"]) {
    assert.ok(data.includes(label), "missing student destination: " + label);
  }
  assert.match(component, /STUDENT_DESTINATIONS\.map/);
  assert.match(component, /Partially connected/);
  assert.match(component, /Coming as services are integrated/);
  assert.match(component, /href="#student-released-results"/);
  assert.match(component, /No sample student, financial or library data is fabricated/);
});

test("student learning and assessment destinations both open the student assignment workflow, never staff Gradebook", async () => {
  const [component, app] = await Promise.all([
    readFile(new URL("./StudentPortalNavigation.tsx", import.meta.url), "utf8"),
    readFile(new URL("./App.tsx", import.meta.url), "utf8")
  ]);
  assert.match(component, /destination\.view === "assessment" \? "learning" : destination\.view/);
  assert.match(app, /view==="learning"\?<><Heading view=\{view\}\/><LearningWorkspace/);
  assert.match(component, /Student assessment navigation opens the student Learning workspace, never the staff Gradebook/);
});

test("student academic records destination targets the released-results section", async () => {
  const component = await readFile(new URL("./StudentPortalNavigation.tsx", import.meta.url), "utf8");
  assert.match(component, /destination\.view === "records"/);
  assert.match(component, /href="#student-released-results"/);
  const results = await readFile(new URL("./StudentReleasedResultsWorkspace.tsx", import.meta.url), "utf8");
  assert.match(results, /id="student-released-results"/);
});

