import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("MAC audit console searches only already-loaded integrity-verified events", async () => {
  const source = await readFile(new URL("./MacPlatformAuditConsole.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('aria-label="Search loaded platform audit events"'));
  assert.ok(source.includes("const visibleEvents = events.filter"));
  assert.ok(source.includes("Showing {visibleEvents.length} of {events.length} loaded events."));
  assert.ok(source.includes("Search covers only pages already loaded from the server."));
  assert.ok(source.includes("Clear search"));
  assert.ok(source.includes("/platform/mac/audit/events/export"));
  assert.ok(source.includes("Export up to 500 events"));
  assert.ok(source.includes("audit.export grant"));
  assert.ok(source.includes("{visibleEvents.map(event"));
});


test("changing either MAC audit date filter invalidates in-flight results and clears the old page", async () => {
  const source = await readFile(new URL("./MacPlatformAuditConsole.tsx", import.meta.url), "utf8");
  const fromInput = source.match(/<input type="datetime-local" value=\{from\} onChange=\{([^}]+(?:\}[^}]*)?)\}\s*\/>/);
  const toInput = source.match(/<input type="datetime-local" value=\{to\} onChange=\{([^}]+(?:\}[^}]*)?)\}\s*\/>/);
  assert.ok(fromInput, "from-date input must have a change handler");
  assert.ok(toInput, "to-date input must have a change handler");
  for (const handler of [fromInput[1], toInput[1]]) {
    assert.match(handler, /requestSequence\.current\s*\+=\s*1/, "filter changes must invalidate pending requests");
    assert.match(handler, /setEvents\(\[\]\)/, "filter changes must clear results from the previous range");
    assert.match(handler, /setCursor\(undefined\)/, "filter changes must clear the previous pagination cursor");
    assert.match(handler, /setBusy\(false\)/, "filter changes must release the stale request loading state");
  }
});
