import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("calendar history exposes restore only for historical draft snapshots and eligible current drafts", async () => {
  const source = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('currentCalendar.status==="draft"&&(currentCalendar.terms??[]).every(term=>term.status==="scheduled")'));
  assert.ok(source.includes('revision.snapshot.status==="draft"&&revision.snapshot.terms?.every(term=>term.status==="scheduled")&&revision.snapshot._id===calendarId'));
  assert.ok(source.includes("Restore this draft snapshot"));
});

test("revision restore sends source revision, current optimistic version and bounded reason", async () => {
  const source = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('"/revisions/restore"'));
  assert.ok(source.includes('sourceRevisionId:revision._id,expectedUpdatedAt:current.updatedAt,reason:revisionRestoreReason.trim()'));
  assert.ok(source.includes("revisionRestoreReason.trim().length<10||revisionRestoreReason.trim().length>500"));
  assert.ok(source.includes("active downstream dependencies"));
});

test("revision restore reloads the current calendar and immutable history and clears state on tenant change", async () => {
  const source = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  const start = source.indexOf("async function restoreCalendarRevision");
  const end = source.indexOf("async function saveCalendar", start);
  const action = source.slice(start, end);
  assert.match(action, /await loadCalendars\(\);[\s\S]*await loadCalendarHistory\(current\._id\)/);
  assert.ok(source.includes('calendarGovernanceSequence.current++;setSaving(false);setTermDependencyTarget(null);setTermCancellationTarget(null);setTermCancellationReason("");setRevisionRestoreTarget(null);setRevisionRestoreReason("");},[activeTenant]'));
  assert.ok(source.includes("The server rechecks revision permissions, current draft version, snapshot eligibility and active downstream dependencies."));
});

test("revision restore ignores late responses and refreshes from a previous tenant", async () => {
  const source = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  const start = source.indexOf("async function restoreCalendarRevision");
  const end = source.indexOf("async function saveCalendar", start);
  const action = source.slice(start, end);
  assert.match(source, /calendarGovernanceSequence\.current\+\+;setSaving\(false\);setTermDependencyTarget/);
  assert.match(action, /const tenantId=getActiveTenantId\(\)/);
  assert.match(action, /const mutation=\+\+calendarGovernanceSequence.current/);
  assert.match(action, /await loadCalendars\(\);[\s\S]*if\(mutation!==calendarGovernanceSequence.current\|\|tenantId!==getActiveTenantId\(\)\)return;[\s\S]*await loadCalendarHistory\(current\._id\)/);
  assert.match(action, /finally\{if\(mutation===calendarGovernanceSequence.current&&tenantId===getActiveTenantId\(\)\)setSaving\(false\);\}/);
});
