import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("academic calendar policy register supports search, lifecycle filtering and accessible reset", async () => {
  const source = await readFile(new URL("./AcademicCalendarPolicyWorkspace.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('aria-label="Search academic calendar policies"'));
  assert.ok(source.includes('aria-label="Filter academic calendar policies by lifecycle"'));
  assert.ok(source.includes("const visibleRows = rows.filter"));
  assert.ok(source.includes("Showing {visibleRows.length} of {rows.length} policy versions"));
  assert.ok(source.includes("No matching policies"));
  assert.ok(source.includes('setQuery(""); setStatusFilter("all");'));
  assert.ok(source.includes("Clear filters"));
});

test("calendar policy mutations cannot publish stale results after the workspace unmounts", async () => {
  const source = await readFile(new URL("./AcademicCalendarPolicyWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /const mutationSequence = useRef\(0\)/);
  assert.match(source, /listSequence\.current \+= 1/);
  assert.match(source, /auditSequence\.current \+= 1/);
  assert.match(source, /mutationSequence\.current \+= 1/);
  assert.match(source, /ulms:tenant-context-changed/);
  assert.match(source, /ulms:session-expired/);
  assert.match(source, /window\.removeEventListener/);
  for (const name of ["async function saveDraft", "async function publish", "async function retirePolicy"]) {
    const start = source.indexOf(name);
    const end = source.indexOf(name === "async function saveDraft" ? "async function publish" : name === "async function publish" ? "async function retirePolicy" : "async function loadAudit", start);
    const action = source.slice(start, end);
    assert.match(action, /const mutation = \+\+mutationSequence\.current/);
    assert.match(action, /if \(mutation !== mutationSequence\.current\) return;/);
    assert.match(action, /if \(mutation === mutationSequence\.current\) setSaving\(false\)/);
  }
});

test("calendar policy mutations report accepted changes separately when the policy register refresh fails", async () => {
  const source = await readFile(new URL("./AcademicCalendarPolicyWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /const loadPolicies = useCallback\(async \(\): Promise<boolean> =>/);
  assert.match(source, /const refreshed = await loadPolicies\(\)/);
  assert.match(source, /The policy save was accepted, but the policy register could not be refreshed/);
  assert.match(source, /Policy publication was accepted, but the policy register could not be refreshed/);
  assert.match(source, /Policy retirement was accepted, but the policy register could not be refreshed/);
  assert.match(source, /return false;/);
  assert.match(source, /return true;/);
});


test("calendar policy mutation responses validate complete payload, identity and lifecycle", async () => {
  const { isPolicyMutationResult } = await import("./calendar-policy-contract.mjs");
  const policy = {
    _id: "p1", policyCode: "AY", version: 2, name: "Academic year", status: "draft",
    timezone: "Europe/Amsterdam", effectiveFrom: "2027-01-01T00:00:00.000Z", effectiveTo: null,
    academicYearBoundary: { month: 9, day: 1 },
    termRules: { minimumTerms: 2, maximumTerms: 4, minimumDurationDays: 30, maximumDurationDays: 180, minimumGapDays: 0, maximumGapDays: 30 },
    registrationWindowDays: 30, examinationWindowDays: 30, holidays: [],
    createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-12-14T00:00:00.000Z"
  };
  assert.equal(isPolicyMutationResult(policy, { policyCode: "AY", name: "Academic year" }, "p1", "draft"), true);
  assert.equal(isPolicyMutationResult(policy, { policyCode: "OTHER" }, "p1", "draft"), false);
  assert.equal(isPolicyMutationResult(policy, {}, "other", "draft"), false);
  assert.equal(isPolicyMutationResult({ ...policy, status: "published" }, {}, "p1", "draft"), false);
  assert.equal(isPolicyMutationResult({ ...policy, termRules: null }, {}, "p1", "draft"), false);
  assert.equal(isPolicyMutationResult({ ...policy, holidays: [{ code: "H1", name: "Holiday", startDate: "2027-01-01", endDate: "2027-01-01" }] },
    { holidays: [] }, "p1", "draft"), false);
  const source = await readFile(new URL("./AcademicCalendarPolicyWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /isPolicyMutationResult\(updated, policyPayload, editing\._id, "draft"\)/);
  assert.match(source, /isPolicyMutationResult\(created, policyPayload, undefined, "draft"\)/);
  assert.match(source, /isPolicyMutationResult\(published, \{\}, policy\._id, "published"\)/);
  assert.match(source, /isPolicyMutationResult\(retired, \{\}, retiring\._id, "retired"\)/);
});

test("academic policy and audit loading states are announced to assistive technology", async () => {
  const source = await readFile(new URL("./AcademicCalendarPolicyWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /className="panel loading" role="status" aria-live="polite" aria-atomic="true">Loading tenant academic policies/);
  assert.match(source, /className="loading" role="status" aria-live="polite" aria-atomic="true">Loading policy audit/);
});


test("academic calendar policy register table exposes a caption and explicit column header semantics", async () => {
  const source = await readFile(new URL("./AcademicCalendarPolicyWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /<table><caption className="sr-only">Tenant-scoped academic calendar policy versions with effective periods, term rules, lifecycle status and available actions<\/caption><thead><tr><th scope="col">Policy<\/th><th scope="col">Effective period<\/th><th scope="col">Term rules<\/th><th scope="col">Status<\/th><th scope="col">Actions<\/th><\/tr><\/thead>/);
});

test("policy editor icon and repeated holiday actions have distinct accessible names", async () => {
  const source = await readFile(new URL("./AcademicCalendarPolicyWorkspace.tsx", import.meta.url), "utf8");
  assert.match(source, /aria-label=\{editing \? "Close policy draft editor" : "Close new policy form"\}/);
  assert.match(source, /aria-label=\{"Remove holiday " \+ \(holiday\.code \|\| index \+ 1\)\}/);
});


test("repeated calendar policy row actions identify the exact policy version", async () => {
  const source = await readFile(new URL("./AcademicCalendarPolicyWorkspace.tsx", import.meta.url), "utf8");
  for (const accessibleName of [
    'aria-label={"Open audit history for " + policy.policyCode + " v" + policy.version}',
    'aria-label={"Edit draft " + policy.policyCode + " v" + policy.version}',
    'aria-label={"Publish " + policy.policyCode + " v" + policy.version}',
    'aria-label={"Retire " + policy.policyCode + " v" + policy.version}'
  ]) assert.ok(source.includes(accessibleName), "Missing contextual policy action name: " + accessibleName);
  for (const handler of ["openAudit(policy)", "beginEdit(policy)", "void publish(policy)", "setRetiring(policy)"]) {
    assert.ok(source.includes(handler), "The existing policy action handler must remain wired: " + handler);
  }
});


test("calendar policy workspace clears protected state on tenant and session lifecycle events", async () => {
  const source = await readFile(new URL("./AcademicCalendarPolicyWorkspace.tsx", import.meta.url), "utf8");
  for (const event of ["ulms:tenant-context-changed", "ulms:session-expired"]) {
    assert.ok(source.includes('window.addEventListener("' + event + '"'));
    assert.ok(source.includes('window.removeEventListener("' + event + '"'));
  }
  const app = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  assert.match(app, /function replaceActiveTenantContext\(tenantId:string\|null\):void/);
  const auth = await readFile(new URL("./auth-client.ts", import.meta.url), "utf8");
  assert.doesNotMatch(app, /ulms:tenant-context-changed/);
  assert.match(auth, /if \(changed && typeof window !== "undefined"\)\s*\{\s*window\.dispatchEvent\(new Event\("ulms:tenant-context-changed"\)\);/);
  assert.match(source, /const clearProtectedPolicyState = \(\) => \{/);
  for (const invalidation of [
    "listSequence.current += 1", "auditSequence.current += 1",
    "mutationSequence.current += 1", "auditIds.current.clear()", "auditCursorKeys.current.clear()"
  ]) assert.ok(source.includes(invalidation), invalidation);
  for (const reset of [
    "setRows([])", "setAuditRows([])", "setAuditPolicy(null)", "setAuditCursor(null)",
    "setAuditHasMore(false)", 'setAuditError("")', "setEditing(null)",
    "setRetiring(null)", 'setRetirementReason("")', "setDraft(blankDraft())",
    "setFormOpen(false)", "setSaving(false)", 'setQuery("")', 'setMessage("")'
  ]) assert.ok(source.includes(reset), reset);
  assert.match(source, /setState\("unauthorized"\)/);
  assert.match(source, /void loadPolicies\(\)/);
});
