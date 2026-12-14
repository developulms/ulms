import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("academic calendar, history and organization loading states announce progress accessibly", async () => {
  const source = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  for (const label of [
    "Loading academic calendars…",
    "Loading calendar history…",
    "Loading academic organization hierarchy…"
  ]) {
    const index = source.indexOf(label);
    assert.notEqual(index, -1, `Missing loading state: ${label}`);
    const markup = source.slice(Math.max(0, index - 180), index);
    assert.match(markup, /role="status"/, `${label} must expose a status role`);
    assert.match(markup, /aria-live="polite"/, `${label} must announce politely`);
    assert.match(markup, /aria-atomic="true"/, `${label} must announce the complete status`);
  }
});
