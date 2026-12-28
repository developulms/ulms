const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException } = require("@nestjs/common");
const { normalizeFeeSchedule, transitionFeeSchedule } = require("../dist/finance/fee-schedule-policy");

const input = (overrides = {}) => normalizeFeeSchedule({
  scheduleId: "fees-2027-program-a",
  tenantId: "university-a",
  programId: "program-a",
  cohortId: "cohort-2027",
  termId: "term-2027",
  currency: "EUR",
  effectiveFrom: "2027-01-01",
  effectiveTo: "2027-12-31",
  createdBy: "finance-author",
  version: 1,
  lines: [
    { code: "TUITION", description: "Tuition fee", amountMinor: 125000, dueOffsetDays: 0, refundable: false },
    { code: "LIBRARY", description: "Library fee", amountMinor: 2500, dueOffsetDays: 30, refundable: true }
  ],
  ...overrides
});

test("normalizes an immutable tenant/program/cohort/term fee schedule in integer minor units", () => {
  const schedule = input();
  assert.equal(schedule.totalMinor, 127500);
  assert.equal(schedule.currency, "EUR");
  assert.equal(schedule.status, "draft");
  assert.equal(Object.isFrozen(schedule), true);
  assert.equal(Object.isFrozen(schedule.lines), true);
  assert.equal(Object.isFrozen(schedule.lines[0]), true);
});

test("rejects malformed scope, currency, dates, version and unsupported fields", () => {
  for (const overrides of [
    { tenantId: "" }, { programId: "../other" }, { currency: "eur" }, { currency: "ZZZ" },
    { effectiveFrom: "2027-02-30" }, { effectiveTo: "2026-12-31" },
    { version: 2 }, { unexpected: true }
  ]) assert.throws(() => input(overrides), BadRequestException);
});

test("rejects duplicate fee codes, unsafe amounts and malformed line rules", () => {
  const base = input();
  for (const lines of [
    [base.lines[0], base.lines[0]],
    [{ ...base.lines[0], amountMinor: -1 }],
    [{ ...base.lines[0], amountMinor: 1.5 }],
    [{ ...base.lines[0], dueOffsetDays: 3651 }],
    [{ ...base.lines[0], refundable: "yes" }],
    [{ ...base.lines[0], extra: true }],
    [{ ...base.lines[0], amountMinor: Number.MAX_SAFE_INTEGER }, { ...base.lines[1], amountMinor: 1 }]
  ]) assert.throws(() => input({ lines }), BadRequestException);
});

test("requires independent publication and enforces optimistic versioning", () => {
  const draft = input();
  assert.throws(() => transitionFeeSchedule(draft, { action: "publish", actorId: "finance-author", expectedVersion: 1, at: "2026-12-22T10:00:00.000Z" }), BadRequestException);
  const published = transitionFeeSchedule(draft, { action: "publish", actorId: "finance-approver", expectedVersion: 1, at: "2026-12-22T10:00:00.000Z" });
  assert.equal(published.status, "published");
  assert.equal(published.version, 2);
  assert.throws(() => transitionFeeSchedule(published, { action: "retire", actorId: "finance-admin", expectedVersion: 1, at: "2026-12-22T11:00:00.000Z" }), BadRequestException);
  const retired = transitionFeeSchedule(published, { action: "retire", actorId: "finance-admin", expectedVersion: 2, at: "2026-12-22T11:00:00.000Z" });
  assert.equal(retired.status, "retired");
  assert.equal(retired.version, 3);
});

test("prevents lifecycle version overflow", () => {
  const draft = input();
  const publishedAtLimit = { ...draft, status: "published", version: Number.MAX_SAFE_INTEGER };
  assert.throws(() => transitionFeeSchedule(publishedAtLimit, {
    action: "retire", actorId: "finance-admin",
    expectedVersion: Number.MAX_SAFE_INTEGER, at: "2026-12-22T11:00:00.000Z"
  }), BadRequestException);
});

test("rejects invalid lifecycle states and timestamps", () => {
  const draft = input();
  for (const transition of [
    { action: "publish", actorId: "approver", expectedVersion: 1, at: "tomorrow" },
    { action: "retire", actorId: "approver", expectedVersion: 1, at: "2026-12-22T10:00:00.000Z" },
    { action: "publish", actorId: "approver", expectedVersion: 2, at: "2026-12-22T10:00:00.000Z" }
  ]) assert.throws(() => transitionFeeSchedule(draft, transition), BadRequestException);
});


test("rejects Proxy-backed schedule, line and transition records before traps execute", () => {
  let invoked = false;
  const hostile = new Proxy({
    scheduleId: "fees-2027-program-a", tenantId: "university-a", programId: "program-a",
    termId: "term-2027", currency: "EUR", effectiveFrom: "2027-01-01",
    createdBy: "finance-author", version: 1, lines: [{ code: "TUITION", description: "Tuition",
      amountMinor: 100, dueOffsetDays: 0, refundable: false }]
  }, {
    getPrototypeOf() { invoked = true; throw new Error("prototype trap"); },
    ownKeys() { invoked = true; throw new Error("keys trap"); }
  });
  assert.throws(() => normalizeFeeSchedule(hostile), BadRequestException);
  assert.equal(invoked, false);

  const draft = input();
  const hostileTransition = new Proxy({
    action: "publish", actorId: "finance-approver", expectedVersion: 1, at: "2026-12-22T10:00:00.000Z"
  }, {
    getPrototypeOf() { invoked = true; throw new Error("transition trap"); }
  });
  assert.throws(() => transitionFeeSchedule(draft, hostileTransition), BadRequestException);
  assert.equal(invoked, false);
});

test("rejects accessor-backed schedule and fee-line fields without invoking getters", () => {
  let invoked = false;
  const schedule = {
    scheduleId: "fees-2027-program-a", tenantId: "university-a", programId: "program-a",
    termId: "term-2027", currency: "EUR", effectiveFrom: "2027-01-01",
    createdBy: "finance-author", version: 1,
    lines: [{ code: "TUITION", description: "Tuition", amountMinor: 100, dueOffsetDays: 0, refundable: false }]
  };
  Object.defineProperty(schedule, "tenantId", {
    enumerable: true, get() { invoked = true; return "university-a"; }
  });
  assert.throws(() => normalizeFeeSchedule(schedule), BadRequestException);
  const line = { code: "TUITION", description: "Tuition", dueOffsetDays: 0, refundable: false };
  Object.defineProperty(line, "amountMinor", {
    enumerable: true, get() { invoked = true; return 100; }
  });
  assert.throws(() => normalizeFeeSchedule({
    scheduleId: "fees-2027-program-a", tenantId: "university-a", programId: "program-a",
    termId: "term-2027", currency: "EUR", effectiveFrom: "2027-01-01",
    createdBy: "finance-author", version: 1, lines: [line]
  }), BadRequestException);
  assert.equal(invoked, false);
});

test("rejects sparse, decorated, subclassed and proxied fee-line arrays", () => {
  const base = input();
  const sparse = [base.lines[0]];
  sparse.length = 2;
  const decorated = [base.lines[0]];
  Object.defineProperty(decorated, "unexpected", { value: true });
  const subclassed = [base.lines[0]];
  Object.setPrototypeOf(subclassed, {});
  const proxied = new Proxy([base.lines[0]], { get() { throw new Error("array trap"); } });
  for (const lines of [sparse, decorated, subclassed, proxied]) {
    assert.throws(() => input({ lines }), BadRequestException);
  }
});

test("revalidates persisted fee schedule state before lifecycle transitions", () => {
  const draft = input();
  assert.throws(() => transitionFeeSchedule({ ...draft, totalMinor: draft.totalMinor + 1 }, {
    action: "publish", actorId: "finance-approver", expectedVersion: 1, at: "2026-12-22T10:00:00.000Z"
  }), BadRequestException);
  assert.throws(() => transitionFeeSchedule({ ...draft, lines: [{ ...draft.lines[0], amountMinor: -1 }] }, {
    action: "publish", actorId: "finance-approver", expectedVersion: 1, at: "2026-12-22T10:00:00.000Z"
  }), BadRequestException);
  const published = transitionFeeSchedule(draft, {
    action: "publish", actorId: "finance-approver", expectedVersion: 1, at: "2026-12-22T10:00:00.000Z"
  });
  assert.throws(() => transitionFeeSchedule({ ...published, publishedBy: "finance-author" }, {
    action: "retire", actorId: "finance-admin", expectedVersion: 2, at: "2026-12-22T11:00:00.000Z"
  }), BadRequestException);
});
