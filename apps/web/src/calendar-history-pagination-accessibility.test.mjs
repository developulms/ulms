import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("calendar history pagination announces in-progress loading to assistive technology", async () => {
  const source = await readFile(new URL("./App.tsx", import.meta.url), "utf8");
  assert.ok(source.includes('<span role="status" aria-live="polite" aria-atomic="true">Loading older versions…</span>'));
});
