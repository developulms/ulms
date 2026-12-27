const test = require("node:test");
const assert = require("node:assert/strict");
const { createRefundRequest, validateRefundApproval } = require("../dist/finance/refund-adjustment-policy");
const input = {
  refundId: "refund-001", paymentId: "payment-2001", learnerId: "learner-12",
  accountReference: "student-account-9", amountMinor: 25000, currency: "EUR",
  reasonCode: "overpayment", reason: "Duplicate transfer confirmed by finance.",
  requestedAt: "2026-12-20T10:00:00Z", idempotencyKey: "refund:payment-2001:001"
};
const context = { paymentId: "payment-2001", learnerId: "learner-12", accountReference: "student-account-9", paymentStatus: "settled", currency: "EUR", remainingRefundableMinor: 50000 };
test("creates immutable draft refund request against trusted settled payment context", () => {
  const request = createRefundRequest(input, context);
  assert.equal(request.status, "draft");
  assert.equal(request.schemaVersion, 1);
  assert.equal(Object.isFrozen(request), true);
});
test("rejects unsettled, currency-mismatched and over-balance refunds", () => {
  assert.throws(() => createRefundRequest(input, { ...context, paymentStatus: "pending" }), TypeError);
  assert.throws(() => createRefundRequest({ ...input, currency: "USD" }, context), TypeError);
  assert.throws(() => createRefundRequest({ ...input, amountMinor: 50001 }, context), TypeError);
});
test("validates amount, references and reason codes", () => {
  assert.throws(() => createRefundRequest({ ...input, amountMinor: 0 }, context), TypeError);
  assert.throws(() => createRefundRequest({ ...input, learnerId: "../other" }, context), TypeError);
  assert.throws(() => createRefundRequest({ ...input, reasonCode: "misc" }, context), TypeError);
  assert.throws(() => createRefundRequest({ ...input, reason: "bad" }, context), TypeError);
});
test("rejects invalid time and caller-supplied tenant or payout secrets", () => {
  assert.throws(() => createRefundRequest({ ...input, requestedAt: "yesterday" }, context), TypeError);
  assert.throws(() => createRefundRequest({ ...input, tenantId: "tenant-1" }, context), TypeError);
  assert.throws(() => createRefundRequest({ ...input, bankAccount: "secret" }, context), TypeError);
});
test("approval evidence requires independent approver and audit references", () => {
  const approval = validateRefundApproval({
    refundId: "refund-001", requesterId: "staff-1", approverId: "staff-2",
    approvedAt: "2026-12-20T10:10:00Z", authorizationReference: "grant-1", auditReference: "audit-1"
  });
  assert.equal(approval.schemaVersion, 1);
  assert.throws(() => validateRefundApproval({
    refundId: "refund-001", requesterId: "staff-1", approverId: "staff-1",
    approvedAt: "2026-12-20T10:10:00Z", authorizationReference: "grant-1", auditReference: "audit-1"
  }), TypeError);
});
test("rejects accessor properties without invoking their getters", () => {
  let invoked = false;
  const hostile = { ...input };
  Object.defineProperty(hostile, "amountMinor", { enumerable: true, get() { invoked = true; throw new Error("getter executed"); } });
  assert.throws(() => createRefundRequest(hostile, context), TypeError);
  assert.equal(invoked, false);
});
test("converts Proxy reflection traps into controlled validation errors", () => {
  const hostileInput = new Proxy(input, { ownKeys() { throw new Error("trap"); } });
  const hostileContext = new Proxy(context, { getPrototypeOf() { throw new Error("trap"); } });
  assert.throws(() => createRefundRequest(hostileInput, context), /safely inspected/);
  assert.throws(() => createRefundRequest(input, hostileContext), /safely inspected/);
});
test("rejects symbol and non-enumerable fields", () => {
  const withSymbol = { ...input, [Symbol("hidden")]: "unexpected" };
  const withHidden = { ...input };
  Object.defineProperty(withHidden, "hidden", { value: true });
  assert.throws(() => createRefundRequest(withSymbol, context), /symbol fields/);
  assert.throws(() => createRefundRequest(withHidden, context), /enumerable data properties/);
});

test("accepts valid UTC instants and rejects normalized dates and control characters", () => {
  assert.equal(createRefundRequest({ ...input, requestedAt: "2026-12-20T10:00:00.123Z" }, context).requestedAt, "2026-12-20T10:00:00.123Z");
  assert.throws(() => createRefundRequest({ ...input, requestedAt: "2026-02-30T10:00:00Z" }, context), TypeError);
  assert.throws(() => createRefundRequest({ ...input, reason: "Invalid" + String.fromCharCode(1) + "rationale" }, context), TypeError);
});

test("binds refund payment, learner and account to trusted payment context", () => {
  assert.throws(() => createRefundRequest({ ...input, paymentId: "payment-other" }, context), /trusted original payment context/);
  assert.throws(() => createRefundRequest({ ...input, learnerId: "learner-other" }, context), /trusted original payment context/);
  assert.throws(() => createRefundRequest({ ...input, accountReference: "account-other" }, context), /trusted original payment context/);
  assert.throws(() => createRefundRequest(input, { ...context, paymentId: "payment-other" }), /trusted original payment context/);
});

test("requires canonical UTC whole seconds or exactly three fractional digits", () => {
  for (const requestedAt of ["2026-12-20T10:00:00Z", "2026-12-20T10:00:00.123Z"]) {
    assert.equal(createRefundRequest({ ...input, requestedAt }, context).requestedAt, requestedAt === "2026-12-20T10:00:00Z" ? "2026-12-20T10:00:00.000Z" : requestedAt);
  }
  for (const requestedAt of ["2026-12-20T10:00:00.1Z", "2026-12-20T10:00:00.12Z", "2026-12-20T10:00:00+01:00", "2026-02-30T10:00:00.000Z"]) {
    assert.throws(() => createRefundRequest({ ...input, requestedAt }, context), TypeError);
  }
  assert.throws(() => validateRefundApproval({
    refundId: "refund-001", requesterId: "staff-1", approverId: "staff-2",
    approvedAt: "2026-12-20T10:10:00.12Z", authorizationReference: "grant-1", auditReference: "audit-1"
  }), TypeError);
});
