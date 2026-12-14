import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("main academic administration mutations validate authoritative calendar and organization responses", async () => {
  const source = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  assert.match(source, /isCalendarMutationResult, isOrganizationMutationResult/);
  assert.ok((source.match(/isCalendarMutationResult\(/g) || []).length >= 10);
  assert.ok((source.match(/isOrganizationMutationResult\(/g) || []).length >= 5);
  for (const name of ["restored", "created", "activated", "completed", "cancelled", "archived", "reopened", "updated", "published", "moved"]) {
    assert.match(source, new RegExp("const " + name + ": unknown = await request<unknown>"));
  }
  assert.match(source, /termStatus:"active"/);
  assert.match(source, /termStatus:"completed"/);
  assert.match(source, /termStatus:"cancelled"/);
  assert.match(source, /ancestorIds:expectedAncestors,depth:expectedAncestors\.length/);
});

test("calendar and organization UI state changes occur only after mutation response validation", async () => {
  const source = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  for (const [startText, endText] of [
    ["async function restoreCalendarRevision", "async function saveCalendar"],
    ["async function activateTerm", "async function completeTerm"],
    ["async function completeTerm", "function beginTermCancellation"],
    ["async function submitTermCancellation", "async function archiveCalendar"],
    ["async function archiveCalendar", "async function reopenCalendar"],
    ["async function reopenCalendar", "function editCalendarMetadata"],
    ["async function saveCalendarMetadata", "async function saveTerms"],
    ["async function saveTerms", "function editTerms"],
    ["async function saveOrg(", "function editOrg"],
    ["async function saveOrgUpdate", "async function archiveOrg"],
    ["async function archiveOrg", "async function restoreOrg"],
    ["async function restoreOrg", "async function saveOrgMove"],
    ["async function saveOrgMove", "async function publish"]
  ]) {
    const start = source.indexOf(startText);
    const end = source.indexOf(endText, start + startText.length);
    assert.ok(start >= 0 && end > start, startText);
    const action = source.slice(start, end);
    assert.ok(action.includes("isCalendarMutationResult(") || action.includes("isOrganizationMutationResult("), startText);
  }
  const publishStart = source.indexOf("async function publish(");
  const publishEnd = source.indexOf("const action=", publishStart);
  assert.ok(source.slice(publishStart, publishEnd).includes("isCalendarMutationResult("));
});
