import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultCommunicationPreferenceMatrix,
  isCommunicationPreferenceMatrix,
  normalizeCommunicationPreferenceMatrix,
  normalizeCommunicationPreferencePatch
} from "./communication-preferences-contract.mjs";

const complete = {
  academic: { inApp: true, email: true, push: false },
  finance: { inApp: true, email: false, push: false },
  service: { inApp: true, email: false, push: true },
  system: { inApp: false, email: true, push: false }
};

test("default matrix is complete and immutable", () => {
  const value = defaultCommunicationPreferenceMatrix();
  assert.deepEqual(Object.keys(value), ["academic", "finance", "service", "system"]);
  assert.equal(value.system.inApp, true);
  assert.equal(Object.isFrozen(value), true);
  assert.equal(Object.isFrozen(value.academic), true);
});

test("validates and normalizes a complete server matrix", () => {
  assert.equal(isCommunicationPreferenceMatrix(complete), true);
  const normalized = normalizeCommunicationPreferenceMatrix(complete);
  assert.equal(normalized.system.inApp, true);
  assert.equal(normalized.finance.email, false);
  assert.equal(Object.isFrozen(normalized.finance), true);
});

test("rejects incomplete, unknown, malformed and non-boolean server values", () => {
  assert.equal(isCommunicationPreferenceMatrix({ academic: complete.academic }), false);
  assert.equal(isCommunicationPreferenceMatrix({ ...complete, unknown: {} }), false);
  assert.equal(isCommunicationPreferenceMatrix({ ...complete, service: { ...complete.service, sms: true } }), false);
  assert.equal(isCommunicationPreferenceMatrix({ ...complete, finance: { ...complete.finance, push: "yes" } }), false);
  assert.throws(() => normalizeCommunicationPreferenceMatrix(null), /COMMUNICATION_PREFERENCE_MATRIX_INVALID/);
});

test("normalizes partial updates without overwriting omitted categories", () => {
  const patch = normalizeCommunicationPreferencePatch({ academic: { email: false }, finance: { push: true } });
  assert.deepEqual(patch, { academic: { email: false }, finance: { push: true } });
  assert.equal(Object.isFrozen(patch), true);
  assert.equal(Object.isFrozen(patch.academic), true);
});

test("system in-app notices cannot be disabled by a client patch", () => {
  const patch = normalizeCommunicationPreferencePatch({ system: { inApp: false, email: false } });
  assert.deepEqual(patch, { system: { inApp: true, email: false } });
});

test("rejects malformed partial updates rather than silently dropping fields", () => {
  assert.throws(() => normalizeCommunicationPreferencePatch([]), /COMMUNICATION_PREFERENCE_PATCH_INVALID/);
  assert.throws(() => normalizeCommunicationPreferencePatch({ finance: { sms: true } }), /COMMUNICATION_PREFERENCE_PATCH_INVALID/);
  assert.throws(() => normalizeCommunicationPreferencePatch({ academic: { email: 1 } }), /COMMUNICATION_PREFERENCE_PATCH_INVALID/);
  assert.throws(() => normalizeCommunicationPreferencePatch({ unknown: { email: true } }), /COMMUNICATION_PREFERENCE_PATCH_INVALID/);
});
