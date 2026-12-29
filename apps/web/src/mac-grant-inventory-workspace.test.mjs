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

test("MAC grant inventory provides accessible current-page search and status filtering", async () => {
  const panel = await readFile(new URL("./MacGrantInventoryPanel.tsx", import.meta.url), "utf8");
  assert.match(panel, /aria-label="Search grants on this page"/);
  assert.match(panel, /aria-label="Filter grants by status"/);
  assert.match(panel, /const visibleItems = items\.filter/);
  assert.match(panel, /Filters do not search other server pages/);
  assert.match(panel, /No grants on this page match the current filters/);
  assert.match(panel, /Clear filters/);
  assert.match(panel, /Showing \{visibleItems\.length\} of \{items\.length\} verified grants on this page/);
});

test("MAC grant inventory can retry a failed or stale read without reusing cached records", async () => {
  const panel = await readFile(new URL("./MacGrantInventoryPanel.tsx", import.meta.url), "utf8");
  assert.match(panel, /const \[refreshKey, setRefreshKey\] = useState\(0\)/);
  assert.match(panel, /const refreshInventory = \(\) =>/);
  assert.match(panel, /setItems\(\[\]\)/);
  assert.match(panel, /setNextOffset\(null\)/);
  assert.match(panel, /setRefreshKey\(current => current \+ 1\)/);
  assert.match(panel, /\[accessToken, offset, refreshKey\]/);
  assert.match(panel, /aria-label="Refresh platform grant inventory"/);
  assert.match(panel, /disabled=\{!accessToken \|\| state === "loading"\}/);
});
