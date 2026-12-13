import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("MAC demo inventory supports safe metadata search and environment filtering", async () => {
  const source = await readFile(new URL("./MacDemoDataConsole.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('aria-label="Search demo datasets"'));
  assert.ok(source.includes('aria-label="Filter demo datasets by environment"'));
  assert.ok(source.includes("const visibleDatasets = datasets.filter"));
  assert.ok(source.includes("Showing ${visibleDatasets.length} of ${datasets.length} registered datasets."));
  assert.ok(source.includes("Dataset count unavailable until inventory access is verified."));
  assert.ok(source.includes("No datasets match the current filters."));
  assert.ok(source.includes("Clear filters"));
  assert.ok(source.includes("{inventoryState === 'ready' && visibleDatasets.map(dataset"));
});

test("MAC demo inventory never treats an unavailable API as an empty registered dataset list", async () => {
  const source = await readFile(new URL("./MacDemoDataConsole.tsx", import.meta.url), "utf8");
  assert.match(source, /'idle' \\| 'loading' \\| 'ready' \\| 'unavailable' \\| 'denied'/);
  assert.match(source, /setInventoryState\\(cause instanceof Error && cause\\.message\\.startsWith\\('Access denied\\.'\\) \\? 'denied' : 'unavailable'\\)/);
  assert.match(source, /The MAC demo-data control-plane API is unavailable/);
  assert.match(source, /The MAC demo-data API denied this session/);
  assert.match(source, /inventoryState === 'ready' && datasets\\.length === 0/);
  assert.doesNotMatch(source, /!busy && datasets\\.length === 0/);
  assert.match(source, /inventoryState !== 'ready'\\) return/);
  assert.match(source, /disabled=\\{busy \\|\\| inventoryState !== 'ready'\\}/);
});
