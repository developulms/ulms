const test = require("node:test");
const assert = require("node:assert/strict");
const { createFinancialAwardProposal, validateFinancialAwardApproval } = require("../dist/finance/financial-award-policy");
const valid = {
  awardId: "award-001", learnerId: "learner-12", kind: "scholarship",
  programReference: "program-4", fundingSourceReference: "fund-2026",
  eligibilityRuleReference: "eligibility-merit-1", currency: "EUR",
  valueType: "fixed_minor", value: 125000, maximumValueMinor: 150000,
  effectiveFrom: "2026-09-01", effectiveTo: "2027-06-30",
  nonStackingGroup: "tuition-support", reason: "Merit award for academic year."
};
test("creates immutable draft award proposal", () => {
  const proposal = createFinancialAwardProposal(valid);
  assert.equal(proposal.schemaVersion, 1);
  assert.equal(proposal.status, "draft");
  assert.equal(Object.isFrozen(proposal), true);
});
test("supports scholarship, sponsorship and waiver categories", () => {
  for (const kind of ["scholarship", "sponsorship", "waiver"]) {
    assert.equal(createFinancialAwardProposal({ ...valid, kind }).kind, kind);
  }
  assert.throws(() => createFinancialAwardProposal({ ...valid, kind: "discount" }), TypeError);
});
test("validates fixed minor-unit values and percentage caps", () => {
  assert.throws(() => createFinancialAwardProposal({ ...valid, value: 0 }), TypeError);
  assert.throws(() => createFinancialAwardProposal({ ...valid, value: 150001 }), TypeError);
  assert.throws(() => createFinancialAwardProposal({ ...valid, value: 10.5 }), TypeError);
  assert.equal(createFinancialAwardProposal({ ...valid, valueType: "percentage", value: 100, maximumValueMinor: undefined }).value, 100);
  assert.throws(() => createFinancialAwardProposal({ ...valid, valueType: "percentage", value: 100.01 }), TypeError);
});
test("requires valid identifiers, funding and eligibility references", () => {
  assert.throws(() => createFinancialAwardProposal({ ...valid, learnerId: "../other" }), TypeError);
  assert.throws(() => createFinancialAwardProposal({ ...valid, fundingSourceReference: "" }), TypeError);
  assert.throws(() => createFinancialAwardProposal({ ...valid, eligibilityRuleReference: "" }), TypeError);
});
test("validates currency, dates and draft-only creation", () => {
  assert.throws(() => createFinancialAwardProposal({ ...valid, currency: "eur" }), TypeError);
  assert.throws(() => createFinancialAwardProposal({ ...valid, effectiveFrom: "2027-07-01" }), TypeError);
  assert.throws(() => createFinancialAwardProposal({ ...valid, effectiveTo: "2026-02-30" }), TypeError);
  assert.throws(() => createFinancialAwardProposal({ ...valid, status: "approved" }), TypeError);
});
test("rejects unknown and sensitive fields", () => {
  assert.throws(() => createFinancialAwardProposal({ ...valid, tenantId: "tenant-1" }), TypeError);
  assert.throws(() => createFinancialAwardProposal({ ...valid, bankAccount: "secret" }), TypeError);
  assert.throws(() => createFinancialAwardProposal(null), TypeError);
});
test("approval evidence requires independent approver and audit references", () => {
  const approval = validateFinancialAwardApproval({
    awardId: "award-001", requesterId: "staff-1", approverId: "staff-2",
    approvedAt: "2026-08-15", authorizationReference: "grant-77", auditReference: "audit-88"
  });
  assert.equal(approval.schemaVersion, 1);
  assert.equal(Object.isFrozen(approval), true);
  assert.throws(() => validateFinancialAwardApproval({
    awardId: "award-001", requesterId: "staff-1", approverId: "staff-1",
    approvedAt: "2026-08-15", authorizationReference: "grant-77", auditReference: "audit-88"
  }), TypeError);
});


test("proposal and approval boundaries reject proxies and accessors without executing traps", () => {
  let invoked = 0;
  const proxy = new Proxy(valid, {
    get() { invoked += 1; throw new Error("get trap executed"); },
    ownKeys() { invoked += 1; throw new Error("ownKeys trap executed"); },
    getPrototypeOf() { invoked += 1; throw new Error("prototype trap executed"); }
  });
  assert.throws(() => createFinancialAwardProposal(proxy), /plain data object/i);
  const accessor = { ...valid };
  Object.defineProperty(accessor, "reason", { enumerable: true, get() { invoked += 1; throw new Error("getter executed"); } });
  assert.throws(() => createFinancialAwardProposal(accessor), /data properties/i);
  const approval = {
    awardId: "award-001", requesterId: "staff-1", approverId: "staff-2",
    approvedAt: "2026-08-15", authorizationReference: "grant-77", auditReference: "audit-88"
  };
  const approvalProxy = new Proxy(approval, {
    get() { invoked += 1; throw new Error("approval get trap executed"); }
  });
  assert.throws(() => validateFinancialAwardApproval(approvalProxy), /plain data object/i);
  const approvalAccessor = { ...approval };
  Object.defineProperty(approvalAccessor, "auditReference", { enumerable: true, get() { invoked += 1; throw new Error("approval getter executed"); } });
  assert.throws(() => validateFinancialAwardApproval(approvalAccessor), /data properties/i);
  assert.equal(invoked, 0);
});

test("approval result is detached from the caller-owned input object", () => {
  const input = {
    awardId: "award-001", requesterId: "staff-1", approverId: "staff-2",
    approvedAt: "2026-08-15", authorizationReference: "grant-77", auditReference: "audit-88"
  };
  const approval = validateFinancialAwardApproval(input);
  input.auditReference = "changed-after-validation";
  assert.equal(approval.auditReference, "audit-88");
});
