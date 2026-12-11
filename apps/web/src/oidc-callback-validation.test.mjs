import test from "node:test";
import assert from "node:assert/strict";
import { validatePendingAuthorization } from "./oidc-callback-validation.mjs";

const now = 1_800_000_000_000;
const pending = {
  state: "expected-state",
  verifier: "v".repeat(64),
  nonce: "n".repeat(48),
  issuer: "https://identity.example.test",
  createdAt: now - 1000
};

test("accepts a matching unexpired OIDC authorization transaction", () => {
  assert.deepEqual(validatePendingAuthorization(JSON.stringify(pending), "expected-state", pending.issuer, now), pending);
});

test("rejects mismatched or missing state before provider error callbacks are handled", () => {
  for (const [raw, state] of [
    [JSON.stringify(pending), "attacker-state"],
    [JSON.stringify(pending), null],
    [null, "expected-state"],
    ["{malformed", "expected-state"]
  ]) assert.throws(() => validatePendingAuthorization(raw, state, pending.issuer, now), /state validation/i);
});

test("rejects expired, future-dated, wrong-issuer and malformed PKCE transactions", () => {
  const cases = [
    { ...pending, createdAt: now - 600_001 },
    { ...pending, createdAt: now + 1 },
    { ...pending, issuer: "https://attacker.example" },
    { ...pending, verifier: "short" },
    { ...pending, nonce: "short" }
  ];
  for (const candidate of cases) {
    assert.throws(() => validatePendingAuthorization(JSON.stringify(candidate), "expected-state", pending.issuer, now), /state validation/i);
  }
});

test("the production callback validates transaction state before handling provider errors", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("./auth-client.ts", import.meta.url), "utf8");
  const validation = source.indexOf("validatePendingAuthorization(rawPending, returnedState, configuredIssuer())");
  const providerError = source.indexOf("if (providerError)");
  assert.ok(validation >= 0, "the production callback must invoke the pure state validator");
  assert.ok(providerError > validation, "provider errors must not bypass state validation");
  assert.ok(source.includes("sessionStorage.removeItem(PENDING_KEY)"), "the pending verifier must be single-use");
});
