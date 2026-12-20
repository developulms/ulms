const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeRegionalSettings, PlatformRegionalSettingsService } = require("../dist/platform-admin/platform-regional-settings.service");

const valid = {
  locale: "en-gb",
  timeZone: "Europe/Amsterdam",
  currency: "EUR",
  academicYearStartMonth: 9
};

test("regional settings canonicalize locale and time zone", () => {
  const result = normalizeRegionalSettings(valid);
  assert.equal(result.locale, "en-GB");
  assert.equal(result.timeZone, "Europe/Amsterdam");
  assert.equal(result.currency, "EUR");
  assert.equal(result.academicYearStartMonth, 9);
});

test("regional settings reject missing, extra, malformed and unsupported values", () => {
  const invalid = [
    null,
    [],
    { ...valid, unknown: true },
    { ...valid, locale: "not_a_locale" },
    { ...valid, timeZone: "Mars/Olympus" },
    { ...valid, currency: "EURO" },
    { ...valid, currency: "ZZZ" },
    { ...valid, academicYearStartMonth: 0 },
    { ...valid, academicYearStartMonth: 13 },
    { ...valid, academicYearStartMonth: 1.5 },
    { locale: "en-GB", timeZone: "Europe/Amsterdam", currency: "EUR" }
  ];
  for (const value of invalid) assert.throws(() => normalizeRegionalSettings(value));
});

test("regional settings delegate tenant/platform versioning and access enforcement to the MAC configuration registry", async () => {
  const calls = [];
  const registry = {
    readCurrent: async (input) => {
      calls.push({ operation: "read", input });
      return { value: valid };
    },
    publish: async (input) => {
      calls.push({ operation: "publish", input });
      return { scope: input.scope, tenantId: input.tenantId, version: 3, createdAt: "2026-12-20T00:00:00.000Z" };
    }
  };
  const service = new PlatformRegionalSettingsService(registry);
  const principal = { subjectId: "platform-admin-1" };
  const read = await service.read({ principal, scope: "tenant", tenantId: "north-campus", requestId: "r1" });
  assert.equal(read.locale, "en-GB");
  assert.equal(calls[0].input.key, "regional.defaults");
  assert.equal(calls[0].input.scope, "tenant");
  const published = await service.publish({
    principal, scope: "platform", tenantId: null, requestId: "r2",
    value: valid, reason: "Approved regional defaults"
  });
  assert.equal(published.version, 3);
  assert.equal(calls[1].input.key, "regional.defaults");
  assert.equal(calls[1].input.scope, "platform");
  assert.equal(calls[1].input.value.locale, "en-GB");
});
