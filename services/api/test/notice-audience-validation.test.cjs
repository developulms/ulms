const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException } = require("@nestjs/common");
const { validateSetNoticeAudience } = require("../dist/notifications/audiences.validation");

const valid = {
  matchMode: "all",
  roleCodes: ["student", "instructor"],
  cohortIds: ["cohort-2026-a"],
  userIds: [],
  expectedUpdatedAt: null
};

test("accepts bounded explicit role, cohort and user selectors", () => {
  assert.doesNotThrow(() => validateSetNoticeAudience(valid));
});

test("rejects broad tenant-wide targeting and unsupported payload keys", () => {
  assert.throws(() => validateSetNoticeAudience({ ...valid, roleCodes: [], cohortIds: [], userIds: [] }), BadRequestException);
  assert.throws(() => validateSetNoticeAudience({ ...valid, tenantId: "another-tenant" }), BadRequestException);
});

test("rejects duplicate, malformed and oversized selectors", () => {
  assert.throws(() => validateSetNoticeAudience({ ...valid, roleCodes: ["student", "student"] }), BadRequestException);
  assert.throws(() => validateSetNoticeAudience({ ...valid, cohortIds: ["  cohort-a"] }), BadRequestException);
  assert.throws(() => validateSetNoticeAudience({ ...valid, userIds: Array.from({ length: 201 }, (_, i) => "user-" + i) }), BadRequestException);
});

test("requires canonical optimistic concurrency for replacement", () => {
  assert.throws(() => validateSetNoticeAudience({ ...valid, expectedUpdatedAt: "yesterday" }), BadRequestException);
  assert.doesNotThrow(() => validateSetNoticeAudience({ ...valid, expectedUpdatedAt: "2026-12-20T10:00:00.000Z" }));
});
