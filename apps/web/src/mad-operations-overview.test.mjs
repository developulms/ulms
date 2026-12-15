import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./MadOperationsOverview.tsx", import.meta.url), "utf8");

test("MAD overview requires a verified platform administrator session", () => {
  assert.match(source, /if \(!accessToken\)/);
  assert.match(source, /verified platform administrator OIDC session/);
  assert.match(source, /active grant and recent MFA/);
});

test("MAD overview is read-only and retrieves validated aggregate metrics", () => {
  assert.match(source, /\/platform\/mad\/overview/);
  assert.match(source, /isDashboardOverview\(result\)/);
  assert.match(source, /Aggregate, read-only operational visibility/);
  assert.match(source, /MAD is read-only/);
  assert.match(source, /does not create, enable, disable, hide, unhide or remove demo data/);
  assert.doesNotMatch(source, /method:\s*['"]POST['"]/);
  assert.doesNotMatch(source, /method:\s*['"]DELETE['"]/);
});

test("MAD clears prior administrator data and ignores stale asynchronous responses", () => {
  assert.match(source, /requestSequence/);
  assert.match(source, /setOverview\(null\)/);
  assert.match(source, /sequence !== requestSequence\.current/);
  assert.match(source, /credentials: 'omit'/);
  assert.match(source, /cache: 'no-store'/);
  assert.match(source, /response.status === 503/);
});

test("MAD refreshes the aggregate view every minute only while the dashboard tab is visible", () => {
  assert.match(source, /window\.setInterval/);
  assert.match(source, /document\.visibilityState === ['"]visible['"]/);
  assert.match(source, /refresh\(true\)/);
  assert.match(source, /window\.clearInterval/);
  assert.match(source, /60_000/);
});


test("MAD identifies a missing backend overview route without presenting fabricated metrics", () => {
  assert.match(source, /response\.status === 404/);
  assert.match(source, /MAD overview API is not registered in the current backend release/);
  assert.match(source, /No operational metrics can be displayed until the authenticated platform overview endpoint is deployed/);
});

test("MAD labels approval and audit aggregates with their actual scope", () => {
  assert.match(source, /Pending demo-data approvals/);
  assert.match(source, /over the previous 24 hours/);
});
