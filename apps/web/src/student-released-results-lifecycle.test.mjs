import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { STUDENT_DESTINATIONS } from "./student-portal-navigation.mjs";

test("student released-results workspace invalidates outstanding reads on unmount", async () => {
  const source = await readFile(new URL("./StudentReleasedResultsWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /import \{ useEffect, useMemo, useRef, useState \} from "react"/);
  assert.match(source, /useEffect\(\(\) => \{/);
  assert.match(source, /loadSequence\.current \+= 1;/);
  assert.match(source, /requestInFlight\.current = false;/);
  assert.match(source, /window\.removeEventListener\("ulms:tenant-context-changed", handleTenantChange\)/);
  assert.match(source, /window\.removeEventListener\("ulms:session-expired", handleSessionExpired\)/);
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


test("student released results clear tenant-scoped snapshots and pagination before reloading after institution switch", async () => {
  const source = await readFile(new URL("./StudentReleasedResultsWorkspace.tsx", import.meta.url), "utf8");
  const start = source.indexOf("const handleTenantChange = () => {");
  const end = source.indexOf("const handleSessionExpired = () => {", start);
  const handler = source.slice(start, end);
  assert.ok(start >= 0 && end > start);
  for (const expected of ["clearProtectedResults();", "setError(\"\");", "void loadResults(false);"]) assert.ok(handler.includes(expected), expected);
  for (const expected of ["setItems([])", "setNextCursor(null)", "setHasMore(false)", "consumedCursors.current.clear()", "loadedSnapshotIds.current.clear()"]) assert.ok(source.includes(expected), expected);
});

test("student released results clear protected academic records and require sign-in on session expiry", async () => {
  const source = await readFile(new URL("./StudentReleasedResultsWorkspace.tsx", import.meta.url), "utf8");
  const start = source.indexOf("const handleSessionExpired = () => {");
  const end = source.indexOf('window.addEventListener("ulms:tenant-context-changed"', start);
  const handler = source.slice(start, end);
  assert.ok(start >= 0 && end > start);
  for (const expected of ["clearProtectedResults();", 'setError("Your session has expired. Sign in again to view released academic results.");', 'setNotice("");']) assert.ok(handler.includes(expected), expected);
  assert.match(source, /window\.addEventListener\("ulms:session-expired", handleSessionExpired\)/);
});
