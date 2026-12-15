import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("academic calendar workspace exposes cancellation only for scheduled terms in published calendars", async () => {
  const source = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('r.status==="published"&&term.status==="scheduled"&&<button type="button" className="text-button muted-action" aria-label={"Cancel term "+term.name+" ("+term.code+")"} onClick={()=>cancelTerm(r,term)}>Cancel term</button>'));
});

test("term cancellation submits the current calendar revision and a bounded reason to the guarded API", async () => {
  const source = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('"/terms/"+encodeURIComponent(term.code)+"/cancel"'));
  assert.ok(source.includes('expectedUpdatedAt:calendar.updatedAt,reason:termCancellationReason.trim()'));
  assert.ok(source.includes('termCancellationReason.trim().length<10||termCancellationReason.trim().length>500'));
  assert.ok(source.includes("The term changed or has active downstream dependencies."));
  assert.ok(source.includes("immutable calendar revision history"));
});

test("term cancellation UI does not treat browser checks as the authorization or dependency boundary", async () => {
  const source = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  assert.ok(source.includes("The server rechecks the current calendar revision and all active term dependencies."));
  assert.ok(source.includes('calendarGovernanceSequence.current++;setSaving(false);setTermDependencyTarget(null);setTermCancellationTarget(null);setTermCancellationReason("");setRevisionRestoreTarget(null);setRevisionRestoreReason("");},[activeTenant])'));
});


test("term cancellation ignores late responses and refreshes from a previous tenant", async () => {
  const source = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  const start = source.indexOf("async function submitTermCancellation");
  const end = source.indexOf("async function archiveCalendar", start);
  const action = source.slice(start, end);
  assert.match(source, /calendarGovernanceSequence=useRef\(0\)/);
  assert.match(source, /calendarGovernanceSequence\.current\+\+;setSaving\(false\);setTermDependencyTarget/);
  assert.match(action, /const tenantId=getActiveTenantId\(\)/);
  assert.match(action, /const mutation=\+\+calendarGovernanceSequence\.current/);
  assert.match(action, /if\(mutation!==calendarGovernanceSequence\.current\|\|tenantId!==getActiveTenantId\(\)\)return;/);
  assert.match(action, /finally\{if\(mutation===calendarGovernanceSequence\.current&&tenantId===getActiveTenantId\(\)\)setSaving\(false\);\}/);
});
