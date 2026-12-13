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
