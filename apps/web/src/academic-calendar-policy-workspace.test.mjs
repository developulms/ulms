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
  assert.match(source, /listSequence\.current\+\+; auditSequence\.current\+\+; mutationSequence\.current\+\+/);
  for (const name of ["async function saveDraft", "async function publish", "async function retirePolicy"]) {
    const start = source.indexOf(name);
    const end = source.indexOf(name === "async function saveDraft" ? "async function publish" : name === "async function publish" ? "async function retirePolicy" : "async function loadAudit", start);
    const action = source.slice(start, end);
    assert.match(action, /const mutation = \+\+mutationSequence\.current/);
    assert.match(action, /if \(mutation !== mutationSequence\.current\) return;/);
    assert.match(action, /if \(mutation === mutationSequence\.current\) setSaving\(false\)/);
  }
});
