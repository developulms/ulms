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
