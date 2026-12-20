const test = require("node:test");
const assert = require("node:assert/strict");
const {
  normalizeCommunicationPreferences,
  isCommunicationChannelEnabled
} = require("../dist/communications/communication-preference-policy");

test("provides complete documented defaults for all categories and channels", () => {
  assert.deepEqual(normalizeCommunicationPreferences(), {
    academic: { inApp: true, email: true, push: false },
    finance: { inApp: true, email: true, push: false },
    service: { inApp: true, email: false, push: false },
    system: { inApp: true, email: true, push: false }
  });
});

test("partial updates preserve defaults and produce a complete immutable matrix", () => {
  const result = normalizeCommunicationPreferences({ academic: { email: false }, service: { push: true } });
  assert.equal(result.academic.inApp, true);
  assert.equal(result.academic.email, false);
  assert.equal(result.academic.push, false);
  assert.equal(result.service.email, false);
  assert.equal(result.service.push, true);
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.academic), true);
});

test("system in-app notices cannot be disabled by user preferences", () => {
  const preferences = normalizeCommunicationPreferences({ system: { inApp: false, email: false } });
  assert.equal(preferences.system.inApp, true);
  assert.equal(preferences.system.email, false);
  assert.equal(isCommunicationChannelEnabled("system", "inApp", preferences), true);
  assert.equal(isCommunicationChannelEnabled("system", "email", preferences), false);
});

test("delivery decisions use the normalized category and channel preference", () => {
  assert.equal(isCommunicationChannelEnabled("academic", "email"), true);
  assert.equal(isCommunicationChannelEnabled("service", "email"), false);
  assert.equal(isCommunicationChannelEnabled("service", "push", { service: { push: true } }), true);
  assert.equal(isCommunicationChannelEnabled("finance", "email", { finance: { email: false } }), false);
});

test("rejects unknown categories, channels and malformed values", () => {
  assert.throws(() => normalizeCommunicationPreferences({ unknown: { email: true } }), /Unsupported communication category/);
  assert.throws(() => normalizeCommunicationPreferences({ academic: { sms: true } }), /Unsupported communication channel/);
  assert.throws(() => normalizeCommunicationPreferences({ academic: { email: "yes" } }), /must be boolean/);
  assert.throws(() => normalizeCommunicationPreferences([]), /must be an object/);
  assert.throws(() => isCommunicationChannelEnabled("academic", "sms"), /Unsupported/);
});
