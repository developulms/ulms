const test = require("node:test");
const assert = require("node:assert/strict");
const { createRefundRequest, validateRefundApproval } = require("../dist/finance/refund-adjustment-policy");
const input = {
  refundId: "refund-001", paymentId: "payment-2001", learnerId: "learner-12",
  accountReference: "student-account-9", amountMinor: 25000, currency: "EUR",
  reasonCode: "overpayment", reason: "Duplicate transfer confirmed by finance.",
  requestedAt: "2026-12-20T10:00:00Z", idempotencyKey: "refund:payment-2001:001"
};
const context = { paymentStatus: "settled", currency: "EUR", remainingRefundableMinor: 50000 };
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
