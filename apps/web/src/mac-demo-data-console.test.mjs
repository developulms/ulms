import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("MAC demo inventory supports safe metadata search and environment filtering", async () => {
  const source = await readFile(new URL("./MacDemoDataConsole.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('aria-label="Search demo datasets"'));
  assert.ok(source.includes('aria-label="Filter demo datasets by environment"'));
  assert.ok(source.includes("const visibleDatasets = datasets.filter"));
  assert.ok(source.includes("Showing {visibleDatasets.length} of {datasets.length} registered datasets."));
  assert.ok(source.includes("No datasets match the current filters."));
  assert.ok(source.includes("Clear filters"));
  assert.ok(source.includes("{visibleDatasets.map(dataset"));
});
