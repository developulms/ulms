import test from "node:test";
import assert from "node:assert/strict";
import { announceSessionInvalidation, subscribeToSessionInvalidation } from "./session-invalidation.mjs";

test("session invalidation broadcasts a non-credential signal", () => {
  const writes = [];
  announceSessionInvalidation({ setItem: (key, value) => writes.push({ key, value }) });
  assert.equal(writes.length, 1);
  assert.equal(writes[0].key, "ulms.session.invalidated");
  assert.match(writes[0].value, /^\d+:\d+\.\d+$/);
});

test("only matching cross-tab storage events invalidate the session", () => {
  const listeners = new Map();
  const target = {
    addEventListener: (name, handler) => listeners.set(name, handler),
    removeEventListener: (name, handler) => { if (listeners.get(name) === handler) listeners.delete(name); }
  };
  let calls = 0;
  const stop = subscribeToSessionInvalidation(() => calls++, target);
  const handler = listeners.get("storage");
  handler({ key: "unrelated", newValue: "1" });
  handler({ key: "ulms.session.invalidated", newValue: null });
  handler({ key: "ulms.session.invalidated", newValue: "timestamp:nonce" });
  assert.equal(calls, 1);
  stop();
  assert.equal(listeners.has("storage"), false);
});

test("storage failures do not interrupt local sign-out cleanup", () => {
  assert.doesNotThrow(() => announceSessionInvalidation({ setItem: () => { throw new Error("blocked"); } }));
  assert.doesNotThrow(() => announceSessionInvalidation());
});
