import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { STUDENT_DESTINATIONS } from "./student-portal-navigation.mjs";

test("student released-results workspace invalidates outstanding reads on unmount", async () => {
  const source = await readFile(new URL("./StudentReleasedResultsWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /import \{ useEffect, useMemo, useRef, useState \} from "react"/);
  assert.match(source, /useEffect\(\(\) => \(\) => \{/);
  assert.match(source, /loadSequence\.current \+= 1;/);
  assert.match(source, /requestInFlight\.current = false;/);
  assert.match(source, /if \(sequence !== loadSequence.current\) return;/);
  assert.match(source, /if \(sequence === loadSequence.current\) \{/);
});

test("student CSV export defers object URL revocation until after the browser consumes the download", async () => {
  const source = await readFile(new URL("./StudentReleasedResultsWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /window\.setTimeout\(\(\) => URL\.revokeObjectURL\(url\), 0\)/);
  assert.doesNotMatch(source, /anchor\.remove\(\);\s*URL\.revokeObjectURL\(url\);/);
});

test("student portal mounts course registration exactly once beside released results and Learning", async () => {
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  const start = app.indexOf('view==="studentPortal"?');
  const end = app.indexOf('view==="facultyPortal"?', start);
  assert.ok(start >= 0 && end > start, "student portal route must exist");
  const portal = app.slice(start, end);
  assert.match(portal, /<StudentReleasedResultsWorkspace/);
  assert.match(portal, /<StudentEnrollmentWorkspace/);
  assert.match(portal, /<LearningWorkspace/);
  assert.match(portal, /<StudentPortalNavigation/);
  assert.equal((portal.match(/<StudentEnrollmentWorkspace/g) ?? []).length, 1);
});

test("student service navigation exposes all eight destinations exactly once with truthful readiness", () => {
  const views = STUDENT_DESTINATIONS.map(item => item.view);
  assert.equal(new Set(views).size, 8);
  assert.equal(views.length, 8);
  assert.deepEqual(STUDENT_DESTINATIONS.filter(item => item.readiness === "planned").map(item => item.view).sort(),
    ["communications", "finance", "library", "studentServices", "timetableAttendance"].sort());
  assert.ok(STUDENT_DESTINATIONS.every(item => item.label && item.detail));
});

test("student assessment destination routes to student Learning and never staff Gradebook", async () => {
  const component = await readFile(new URL("./StudentPortalNavigation.tsx", import.meta.url), "utf8");
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  assert.match(component, /destination\.view === "assessment" \? "learning" : destination\.view/);
  assert.match(component, /never the staff Gradebook/);
  assert.match(app, /view==="learning"\?<><Heading view=\{view\}\/><LearningWorkspace/);
  assert.doesNotMatch(component, /onNavigate\("assessment"\)/);
});

test("student academic records card anchors to the released-results workspace", async () => {
  const component = await readFile(new URL("./StudentPortalNavigation.tsx", import.meta.url), "utf8");
  const results = await readFile(new URL("./StudentReleasedResultsWorkspace.tsx", import.meta.url), "utf8");
  assert.match(component, /destination\.view === "records"/);
  assert.match(component, /href="#student-released-results"/);
  assert.match(results, /id="student-released-results"/);
});

test("student service card labels disclose partial and planned service readiness", async () => {
  const component = await readFile(new URL("./StudentPortalNavigation.tsx", import.meta.url), "utf8");
  assert.match(component, /Partially connected/);
  assert.match(component, /Coming as services are integrated/);
  assert.match(component, /No sample student, financial or library data is fabricated/);
});


test("published student result table uses explicit column header semantics", async () => {
 const source = await readFile(new URL("./StudentReleasedResultsWorkspace.tsx", import.meta.url), "utf8");
 assert.match(source, /<caption>Published result entries<\/caption>/);
 assert.equal((source.match(/<th scope="col">/g) ?? []).length, 3);
 assert.equal((source.match(/<th>/g) ?? []).length, 0);
});


test("released results clear tenant-scoped snapshots and pagination when the active institution changes", async () => {
  const source = await readFile(new URL("./StudentReleasedResultsWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('window.addEventListener("ulms:tenant-context-changed", handleTenantChange)'));
  const start = source.indexOf("const handleTenantChange = () => {");
  const end = source.indexOf("const handleSessionExpired = () => {", start);
  const handler = source.slice(start, end);
  assert.ok(start >= 0 && end > start);
  for (const expected of ["clearHistory();", 'setError("");', "Institution changed. Load released results again to retrieve records for the active institution."]) assert.ok(handler.includes(expected), expected);
  for (const expected of ["consumedCursors.current.clear()", "loadedSnapshotIds.current.clear()", "setItems([])", "setNextCursor(null)", "setHasMore(false)", "setLoaded(false)"]) assert.ok(source.includes(expected), expected);
  assert.ok(source.includes('window.removeEventListener("ulms:tenant-context-changed", handleTenantChange)'));
});

test("released results clear protected snapshots and require sign-in when the session expires", async () => {
  const source = await readFile(new URL("./StudentReleasedResultsWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('window.addEventListener("ulms:session-expired", handleSessionExpired)'));
  const start = source.indexOf("const handleSessionExpired = () => {");
  const end = source.indexOf('window.addEventListener("ulms:tenant-context-changed"', start);
  const handler = source.slice(start, end);
  assert.ok(start >= 0 && end > start);
  for (const expected of ["clearHistory();", 'setNotice("");', "Your session has expired. Sign in again to access released academic results."]) assert.ok(handler.includes(expected), expected);
  assert.ok(source.includes('window.removeEventListener("ulms:session-expired", handleSessionExpired)'));
});
