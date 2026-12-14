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
  for (const field of ["from", "to"]) {
    assert.ok(source.includes(`value={${field}} onChange={e => { requestSequence.current += 1; ${field === "from" ? "setFrom" : "setTo"}(e.target.value); setEvents([]); setCursor(undefined); setBusy(false); setError(""); setNotice(""); }}`),
      `${field} date changes must invalidate pending requests and clear prior results`);
  }
});


test("changing MAC audit date filters invalidates an in-flight export", async () => {
  const source = await readFile(new URL("./MacPlatformAuditConsole.tsx", import.meta.url), "utf8");
  assert.match(source, /const exportSequence = useRef\\(0\\)/);
  assert.match(source, /const sequence = \\+\\+exportSequence\\.current/);
  assert.match(source, /const requestedFrom = from/);
  assert.match(source, /const requestedTo = to/);
  assert.match(source, /if \\(sequence !== exportSequence\\.current\\) return;/);
  for (const setter of ["setFrom", "setTo"]) {
    const handler = source.slice(source.indexOf(setter + "(e.target.value)") - 100, source.indexOf(setter + "(e.target.value)") + 180);
    assert.match(handler, /exportSequence\\.current \\+= 1/);
    assert.match(handler, /setExporting\\(false\\)/);
  }
  assert.match(source, /finally \\{ if \\(sequence === exportSequence\\.current\\) setExporting\\(false\\); \\}/);
});
