const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createNoticeDraft,
  evaluateNoticeLifecycle
} = require("../dist/communications/notice-publishing-policy");

const now = new Date("2026-12-21T11:00:00.000Z");
const future = new Date("2026-12-21T12:00:00.000Z");
const expiry = new Date("2026-12-22T12:00:00.000Z");
function draft(overrides = {}) {
  return {
    noticeId: "notice-1", title: "  Semester registration  ", body: "  Registration opens next week.  ",
    category: "academic", publishAt: "2026-12-21T12:00:00.000Z",
    expiresAt: "2026-12-22T12:00:00.000Z", createdAt: "2026-12-21T09:00:00.000Z", ...overrides
  };
}
function decision(overrides = {}) {
  return {
    currentStatus: "draft", requestedAction: "publish", tenantScopeVerified: true,
    hasPublishPermission: true, hasWithdrawPermission: true, now,
    publishAt: undefined, expiresAt: undefined, ...overrides
  };
}

test("creates a frozen normalized notice draft without publishing or persisting it", () => {
  const result = createNoticeDraft(draft());
  assert.equal(result.title, "Semester registration");
  assert.equal(result.body, "Registration opens next week.");
  assert.equal(result.status, "draft");
  assert.equal(result.schemaVersion, 1);
  assert.ok(Object.isFrozen(result));
});

test("rejects malformed identifiers, unsupported fields, unsafe text and unknown categories", () => {
  for (const value of [
    draft({ noticeId: "../notice" }), draft({ tenantId: "tenant-a" }),
    draft({ title: "<b>Unsafe</b>" }), draft({ body: "<script>unsafe</script>" }),
    draft({ category: "marketing" }), draft({ createdAt: "invalid" })
  ]) assert.throws(() => createNoticeDraft(value), TypeError);
});

test("validates publication and expiry instants and requires expiry after publication", () => {
  assert.throws(() => createNoticeDraft(draft({ publishAt: "invalid" })), /publication time/);
  assert.throws(() => createNoticeDraft(draft({
    publishAt: "2026-12-22T12:00:00.000Z", expiresAt: "2026-12-22T11:00:00.000Z"
  })), /expiry must be later/);
});

test("requires trusted tenant scope and an explicit publisher permission", () => {
  assert.equal(evaluateNoticeLifecycle(decision({ tenantScopeVerified: false })).code, "TENANT_SCOPE_REQUIRED");
  assert.equal(evaluateNoticeLifecycle(decision({ hasPublishPermission: false })).code, "NOTICE_PUBLISH_PERMISSION_REQUIRED");
});

test("schedules a draft only for a future publication instant", () => {
  assert.deepEqual(evaluateNoticeLifecycle(decision({
    requestedAction: "schedule", publishAt: future, expiresAt: expiry
  })), { allowed: true, action: "schedule", status: "scheduled" });
  assert.equal(evaluateNoticeLifecycle(decision({
    requestedAction: "schedule", publishAt: now
  })).code, "FUTURE_PUBLICATION_TIME_REQUIRED");
});

test("publishes drafts when due and refuses early or expired notices", () => {
  assert.deepEqual(evaluateNoticeLifecycle(decision()), { allowed: true, action: "publish", status: "published" });
  assert.equal(evaluateNoticeLifecycle(decision({ publishAt: future })).code, "NOTICE_PUBLICATION_NOT_DUE");
  assert.equal(evaluateNoticeLifecycle(decision({ expiresAt: now })).code, "NOTICE_EXPIRED");
});

test("prevents invalid lifecycle transitions and makes publish idempotent", () => {
  assert.equal(evaluateNoticeLifecycle(decision({ currentStatus: "withdrawn" })).code, "NOTICE_CANNOT_BE_PUBLISHED");
  assert.equal(evaluateNoticeLifecycle(decision({ currentStatus: "published" })).action, "unchanged");
  assert.equal(evaluateNoticeLifecycle(decision({ currentStatus: "scheduled", requestedAction: "schedule", publishAt: future })).code, "NOTICE_CANNOT_BE_SCHEDULED");
});

test("withdraws scheduled or published notices only with explicit withdrawal permission", () => {
  assert.deepEqual(evaluateNoticeLifecycle(decision({
    currentStatus: "published", requestedAction: "withdraw", hasWithdrawPermission: true
  })), { allowed: true, action: "withdraw", status: "withdrawn" });
  assert.equal(evaluateNoticeLifecycle(decision({
    currentStatus: "published", requestedAction: "withdraw", hasWithdrawPermission: false
  })).code, "NOTICE_WITHDRAW_PERMISSION_REQUIRED");
  assert.deepEqual(evaluateNoticeLifecycle(decision({
    currentStatus: "withdrawn", requestedAction: "withdraw"
  })), { allowed: true, action: "unchanged", status: "withdrawn" });
});

test("fails closed for malformed policy inputs and impossible date ranges", () => {
  assert.equal(evaluateNoticeLifecycle(null).code, "INVALID_INPUT");
  assert.equal(evaluateNoticeLifecycle(decision({ now: "not-a-date" })).code, "INVALID_INPUT");
  assert.equal(evaluateNoticeLifecycle(decision({ publishAt: expiry, expiresAt: future })).code, "INVALID_INPUT");
});
