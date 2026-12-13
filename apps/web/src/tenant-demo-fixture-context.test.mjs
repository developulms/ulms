import test from "node:test";
import assert from "node:assert/strict";
import { isCurrentTenantFixtureRequest } from "./tenant-demo-fixture-context.mjs";

test("accepts only the active non-aborted fixture request", () => {
  const active = new AbortController();
  const stale = new AbortController();
  assert.equal(isCurrentTenantFixtureRequest(active, active), true);
  assert.equal(isCurrentTenantFixtureRequest(active, stale), false);
  assert.equal(isCurrentTenantFixtureRequest(null, active), false);
});

test("rejects a request after its tenant or session context is invalidated", () => {
  const controller = new AbortController();
  controller.abort();
  assert.equal(isCurrentTenantFixtureRequest(controller, controller), false);
});
