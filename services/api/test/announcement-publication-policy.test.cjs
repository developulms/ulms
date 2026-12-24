const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException } = require("@nestjs/common");
const {
  normalizeAnnouncementDraft,
  evaluateAnnouncementTransition
} = require("../dist/communications/announcement-publication-policy");

const draft = (overrides = {}) => normalizeAnnouncementDraft({
  announcementId: "notice-2027-01",
  tenantId: "university-a",
  createdBy: "publisher-1",
  audienceId: "students-2027",
  version: 1,
  title: "Registration opens",
  body: "Registration for the next academic term is now open.",
  locale: "en-us",
  ...overrides
});
const transition = (current, action, overrides = {}) => evaluateAnnouncementTransition(current, {
  action, actorId: "publisher-1", expectedVersion: current.version,
  at: "2026-12-22T10:00:00.000Z", ...overrides
});

test("normalizes a tenant-bound immutable draft and canonical locale", () => {
  const value = draft();
  assert.equal(value.locale, "en-US");
  assert.equal(value.status, "draft");
  assert.equal(value.version, 1);
  assert.equal(Object.isFrozen(value), true);
});

test("rejects malformed, cross-scope-shaped and unsupported draft metadata", () => {
  for (const overrides of [
    { announcementId: "../other" },
    { tenantId: "" },
    { version: 2 },
    { title: " " },
    { title: "x".repeat(181) },
    { body: "x".repeat(12001) },
    { locale: "not a locale" },
    { unexpected: true },
    { scheduledAt: "tomorrow" }
  ]) assert.throws(() => draft(overrides), BadRequestException);
});

test("requires creator submission and a distinct approver before publication", () => {
  const value = draft();
  assert.equal(transition(value, "submit").announcement.status, "pendingApproval");
  const submitted = transition(value, "submit").announcement;
  assert.equal(transition(submitted, "approve").code, "ANNOUNCEMENT_INDEPENDENT_APPROVAL_REQUIRED");
  const approved = transition(submitted, "approve", { actorId: "registrar-2", approvalId: "approval-1" });
  assert.equal(approved.allowed, true);
  assert.equal(approved.announcement.status, "published");
  assert.equal(approved.announcement.approval.approvedBy, "registrar-2");
  assert.equal(approved.announcement.version, 3);
});

test("schedules future publication and rejects early publishing", () => {
  const value = draft({ scheduledAt: "2027-01-05T09:00:00.000Z" });
  const submitted = transition(value, "submit").announcement;
  const scheduled = transition(submitted, "approve", {
    actorId: "registrar-2", approvalId: "approval-2"
  });
  assert.equal(scheduled.announcement.status, "scheduled");
  assert.equal(transition(scheduled.announcement, "publish", {
    actorId: "worker-1", at: "2027-01-05T08:59:59.999Z"
  }).code, "ANNOUNCEMENT_NOT_DUE");
  const published = transition(scheduled.announcement, "publish", {
    actorId: "worker-1", at: "2027-01-05T09:00:00.000Z"
  });
  assert.equal(published.allowed, true);
  assert.equal(published.announcement.status, "published");
});

test("enforces optimistic versions and terminal withdrawal with audit reason", () => {
  const value = draft();
  assert.equal(transition(value, "submit", { expectedVersion: 2 }).code, "ANNOUNCEMENT_VERSION_CONFLICT");
  assert.throws(() => transition(value, "submit", { expectedVersion: -1 }), BadRequestException);
  assert.throws(() => transition(value, "withdraw", { reason: "short" }), BadRequestException);
  const withdrawn = transition(value, "withdraw", { reason: "Superseded by corrected notice" });
  assert.equal(withdrawn.announcement.status, "withdrawn");
  assert.equal(withdrawn.announcement.withdrawalReason, "Superseded by corrected notice");
  assert.equal(transition(withdrawn.announcement, "submit").code, "ANNOUNCEMENT_WITHDRAWN");
});

test("prevents non-creators submitting another publisher's draft", () => {
  const value = draft();
  assert.equal(transition(value, "submit", { actorId: "other-publisher" }).code, "ANNOUNCEMENT_SUBMITTER_MISMATCH");
});

test("fails closed for corrupt persisted lifecycle state and unsupported transition fields", () => {
  const value = draft();
  assert.throws(() => transition({ ...value, version: 0 }, "submit"), BadRequestException);
  assert.throws(() => transition({ ...value, status: "invented" }, "submit"), BadRequestException);
  assert.throws(() => evaluateAnnouncementTransition(value, {
    action: "submit", actorId: "publisher-1", expectedVersion: 1,
    at: "2026-12-22T10:00:00.000Z", tenantId: "untrusted-tenant"
  }), BadRequestException);
});


test("rejects malformed or self-approved persisted approval evidence", () => {
  const value = draft({ scheduledAt: "2027-01-05T09:00:00.000Z" });
  const submitted = transition(value, "submit").announcement;
  const scheduled = transition(submitted, "approve", {
    actorId: "registrar-2", approvalId: "approval-3"
  }).announcement;
  assert.throws(() => transition({
    ...scheduled,
    approval: { approvalId: "approval-3", approvedBy: "registrar-2" }
  }, "publish"), BadRequestException);
  assert.throws(() => transition({
    ...scheduled,
    approval: { ...scheduled.approval, approvedBy: "publisher-1" }
  }, "publish"), BadRequestException);
  assert.throws(() => transition({
    ...scheduled,
    approval: undefined
  }, "publish"), BadRequestException);
});

test("copies and freezes validated persisted approval evidence in denied snapshots", () => {
  const value = draft({ scheduledAt: "2027-01-05T09:00:00.000Z" });
  const submitted = transition(value, "submit").announcement;
  const scheduled = transition(submitted, "approve", {
    actorId: "registrar-2", approvalId: "approval-4"
  }).announcement;
  const mutableApproval = { ...scheduled.approval };
  const result = transition({ ...scheduled, approval: mutableApproval }, "publish", {
    actorId: "worker-1", at: "2027-01-05T08:59:59.999Z"
  });
  assert.equal(result.code, "ANNOUNCEMENT_NOT_DUE");
  assert.equal(Object.isFrozen(result.announcement.approval), true);
  mutableApproval.approvedBy = "attacker";
  assert.equal(result.announcement.approval.approvedBy, "registrar-2");
});


test("rejects non-enumerable announcement draft fields", () => {
  const input = {
    announcementId: "notice-2027-01",
    tenantId: "university-a",
    createdBy: "publisher-1",
    audienceId: "students-2027",
    version: 1,
    title: "Registration opens",
    body: "Registration for the next academic term is now open.",
    locale: "en-US"
  };
  Object.defineProperty(input, "scheduledAt", { value: null, enumerable: false });
  assert.throws(() => normalizeAnnouncementDraft(input), BadRequestException);
});

test("rejects announcement accessors without invoking them", () => {
  let invoked = false;
  const input = {
    announcementId: "notice-2027-01",
    tenantId: "university-a",
    createdBy: "publisher-1",
    audienceId: "students-2027",
    version: 1,
    title: "Registration opens",
    body: "Registration for the next academic term is now open.",
    locale: "en-US"
  };
  Object.defineProperty(input, "scheduledAt", {
    enumerable: true,
    get() { invoked = true; return null; }
  });
  assert.throws(() => normalizeAnnouncementDraft(input), BadRequestException);
  assert.equal(invoked, false);
});

test("rejects hostile proxy announcement records when reflection throws", () => {
  const input = new Proxy({
    announcementId: "notice-2027-01",
    tenantId: "university-a",
    createdBy: "publisher-1",
    audienceId: "students-2027",
    version: 1,
    title: "Registration opens",
    body: "Registration for the next academic term is now open.",
    locale: "en-US"
  }, { ownKeys() { throw new Error("blocked"); } });
  assert.throws(() => normalizeAnnouncementDraft(input), BadRequestException);
});

test("rejects inherited announcement draft fields", () => {
  const input = Object.assign(Object.create({ tenantId: "university-a" }), {
    announcementId: "notice-2027-01",
    createdBy: "publisher-1",
    audienceId: "students-2027",
    version: 1,
    title: "Registration opens",
    body: "Registration for the next academic term is now open.",
    locale: "en-US"
  });
  assert.throws(() => normalizeAnnouncementDraft(input), BadRequestException);
});

test("fails closed on revoked proxy announcement records", () => {
  const revoked = Proxy.revocable({
    announcementId: "notice-2027-01",
    tenantId: "university-a",
    createdBy: "publisher-1",
    audienceId: "students-2027",
    version: 1,
    title: "Registration opens",
    body: "Registration for the next academic term is now open.",
    locale: "en-US"
  }, {});
  revoked.revoke();
  assert.throws(() => normalizeAnnouncementDraft(revoked.proxy), BadRequestException);
});
