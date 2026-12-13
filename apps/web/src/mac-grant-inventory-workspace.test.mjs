import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
test("MAC authorization policy workspace integrates the protected grant inventory", async () => {
  const source = await readFile(new URL("./MacAuthorizationPolicyConsole.tsx", import.meta.url), "utf8");
  assert.match(source, /MacGrantInventoryPanel/);
  const panel = await readFile(new URL("./MacGrantInventoryPanel.tsx", import.meta.url), "utf8");
  assert.match(panel, /platform\/mac\/grants/);
  assert.match(panel, /credentials: "omit"/);
  assert.match(panel, /cache: "no-store"/);
  assert.match(panel, /isPlatformAdminGrantInventory/);
  assert.match(panel, /AbortController/);
  assert.match(panel, /recent MFA/);
});