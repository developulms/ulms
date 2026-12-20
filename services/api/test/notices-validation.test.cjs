const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException } = require("@nestjs/common");
const { validateCreateNotice, validateUpdateNotice, validateScheduleNotice, validateNoticeConcurrency } = require("../dist/notifications/notices.validation");

test("notice validation accepts bounded content and exact lifecycle payloads", () => {
  assert.doesNotThrow(() => validateCreateNotice({ title: "Campus closure", body: "The campus will be closed." }));
  assert.doesNotThrow(() => validateUpdateNotice({ title: "Updated campus closure", body: "Updated details.", expectedUpdatedAt: "2026-12-20T10:00:00.000Z" }));
  assert.doesNotThrow(() => validateNoticeConcurrency({ expectedUpdatedAt: "2026-12-20T10:00:00.000Z" }));
});

test("notice validation rejects extra fields, malformed timestamps and oversized content", () => {
  for (const value of [
    { title: "ok", body: "body", tenantId: "other" },
    { title: "Valid title", body: "body", extra: true },
    { title: "Valid title", body: "body", expectedUpdatedAt: "yesterday" },
    { title: "Valid title", body: "body", expectedUpdatedAt: "2026-12-20T10:00:00.000Z", unexpected: true }
  ]) assert.throws(() => value.expectedUpdatedAt ? validateUpdateNotice(value) : validateCreateNotice(value), BadRequestException);
  assert.throws(() => validateCreateNotice({ title: "  ", body: "body" }), BadRequestException);
  assert.throws(() => validateCreateNotice({ title: "Valid title", body: "x".repeat(8001) }), BadRequestException);
});

test("notice scheduling requires a future canonical timestamp within one year", () => {
  assert.throws(() => validateScheduleNotice({ scheduledAt: "2020-01-01T00:00:00.000Z", expectedUpdatedAt: "2026-12-20T10:00:00.000Z" }), BadRequestException);
  assert.throws(() => validateScheduleNotice({ scheduledAt: "not-a-date", expectedUpdatedAt: "2026-12-20T10:00:00.000Z" }), BadRequestException);
  assert.throws(() => validateScheduleNotice({ scheduledAt: "2026-12-20T10:00:00.000Z", expectedUpdatedAt: "2026-12-20T10:00:00.000Z" }), BadRequestException);
});
