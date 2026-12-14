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
    assert.ok(source.includes(`value={${field}} onChange={e => { requestSequence.current += 1; exportSequence.current += 1; ${field === "from" ? "setFrom" : "setTo"}(e.target.value); setEvents([]); setCursor(undefined); setBusy(false); setExporting(false); setError(""); setNotice(""); }}`),
      `${field} date changes must invalidate pending requests and clear prior results`);
  }
});

test("changing MAC audit date filters invalidates an in-flight export", async () => {
  const source = await readFile(new URL("./MacPlatformAuditConsole.tsx", import.meta.url), "utf8");
  assert.ok(source.includes("const exportSequence = useRef(0)"));
  assert.ok(source.includes("const sequence = ++exportSequence.current"));
  assert.ok(source.includes("const requestedFrom = from"));
  assert.ok(source.includes("const requestedTo = to"));
  assert.ok(source.includes("if (sequence !== exportSequence.current) return;"));
  assert.ok(source.includes("requestSequence.current += 1; exportSequence.current += 1; setFrom(e.target.value)"));
  assert.ok(source.includes("requestSequence.current += 1; exportSequence.current += 1; setTo(e.target.value)"));
  assert.ok(source.includes(`setExporting(false); setError(""); setNotice("");`));
  assert.ok(source.includes("finally { if (sequence === exportSequence.current) setExporting(false); }"));
});
