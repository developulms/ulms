import test from "node:test";
import assert from "node:assert/strict";
import { classifyAuthFailure } from "./auth-http-response.mjs";

test("401 is a session-expiry signal", () => {
  assert.equal(classifyAuthFailure(401), "session-expired");
});

test("403 is an authorization denial and does not expire the session", () => {
  assert.equal(classifyAuthFailure(403), "forbidden");
});

test("non-authentication responses do not change session state", () => {
  for (const status of [200, 201, 204, 400, 404, 409, 422, 500, 503]) {
    assert.equal(classifyAuthFailure(status), null, String(status));
  }
});
