const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeLocalizationSettings } = require("../dist/platform/localization-policy");

const valid = {
  locale: "en-gb",
  timeZone: "Europe/Amsterdam",
  currency: "EUR",
  academicCalendar: { yearStartMonth: 9, yearStartDay: 1, weekStartsOn: 1 }
};

test("canonicalizes locale and returns immutable explicit regional settings", () => {
  const result = normalizeLocalizationSettings(valid);
  assert.equal(result.locale, "en-GB");
  assert.equal(result.timeZone, "Europe/Amsterdam");
  assert.equal(result.currency, "EUR");
  assert.deepEqual(result.academicCalendar, { yearStartMonth: 9, yearStartDay: 1, weekStartsOn: 1 });
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.academicCalendar), true);
});

test("accepts leap-day academic year boundaries", () => {
  const result = normalizeLocalizationSettings({
    ...valid, academicCalendar: { yearStartMonth: 2, yearStartDay: 29, weekStartsOn: 0 }
  });
  assert.equal(result.academicCalendar.yearStartDay, 29);
});

test("rejects malformed locale, time zone and currency", () => {
  assert.throws(() => normalizeLocalizationSettings({ ...valid, locale: "not a locale!" }), /BCP 47/);
  assert.throws(() => normalizeLocalizationSettings({ ...valid, timeZone: "Mars/Olympus" }), /IANA time zone/);
  assert.throws(() => normalizeLocalizationSettings({ ...valid, currency: "eur" }), /ISO 4217/);
  assert.throws(() => normalizeLocalizationSettings({ ...valid, currency: "ZZZ" }), /supported by the runtime/);
});

test("rejects invalid academic calendar boundaries", () => {
  assert.throws(() => normalizeLocalizationSettings({
    ...valid, academicCalendar: { yearStartMonth: 13, yearStartDay: 1, weekStartsOn: 1 }
  }), /start month/);
  assert.throws(() => normalizeLocalizationSettings({
    ...valid, academicCalendar: { yearStartMonth: 4, yearStartDay: 31, weekStartsOn: 1 }
  }), /start day/);
  assert.throws(() => normalizeLocalizationSettings({
    ...valid, academicCalendar: { yearStartMonth: 9, yearStartDay: 1, weekStartsOn: 7 }
  }), /Week start/);
});

test("rejects missing and non-object input", () => {
  assert.throws(() => normalizeLocalizationSettings(), /must be an object/);
  assert.throws(() => normalizeLocalizationSettings([]), /must be an object/);
  assert.throws(() => normalizeLocalizationSettings({ ...valid, academicCalendar: null }), /must be an object/);
});
