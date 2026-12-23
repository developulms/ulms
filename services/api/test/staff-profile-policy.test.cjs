const test = require("node:test");
const assert = require("node:assert/strict");
const {
  normalizeStaffProfileProposal,
  validateStaffProfileApproval
} = require("../dist/people/staff-profile-policy");

const valid = {
  profileReference: "profile-001",
  personReference: "person-041",
  staffNumber: "EMP-2026-041",
  givenName: "Amina",
  familyName: "Okafor",
  displayName: "Dr Amina Okafor",
  affiliations: [
    { organizationReference: "faculty-science", type: "faculty", effectiveFrom: "2026-09-01" },
    { organizationReference: "department-computing", type: "department", effectiveFrom: "2026-09-01" }
  ],
  effectiveFrom: "2026-09-01"
};

test("normalizes a minimal immutable staff profile proposal", () => {
  const profile = normalizeStaffProfileProposal(valid);
  assert.equal(profile.schemaVersion, 1);
  assert.equal(profile.status, "draft");
  assert.equal(Object.isFrozen(profile), true);
  assert.equal(Object.isFrozen(profile.affiliations), true);
  assert.equal(Object.isFrozen(profile.affiliations[0]), true);
});

test("supports faculty, school, department, research and administrative affiliations", () => {
  for (const type of ["faculty", "school", "department", "research_unit", "administrative_unit"]) {
    assert.equal(normalizeStaffProfileProposal({
      ...valid,
      affiliations: [{ organizationReference: "org-1", type, effectiveFrom: "2026-09-01" }]
    }).affiliations[0].type, type);
  }
});

test("requires valid identifiers, bounded names and a valid effective period", () => {
  assert.throws(() => normalizeStaffProfileProposal({ ...valid, personReference: "../other" }), TypeError);
  assert.throws(() => normalizeStaffProfileProposal({ ...valid, staffNumber: "" }), TypeError);
  assert.throws(() => normalizeStaffProfileProposal({ ...valid, givenName: " Amina" }), TypeError);
  assert.throws(() => normalizeStaffProfileProposal({ ...valid, familyName: "x".repeat(121) }), TypeError);
  assert.throws(() => normalizeStaffProfileProposal({ ...valid, effectiveFrom: "2026-02-30" }), TypeError);
  assert.throws(() => normalizeStaffProfileProposal({ ...valid, effectiveTo: "2026-08-31" }), TypeError);
});

test("rejects malformed, duplicate-shaped and unbounded affiliation inputs", () => {
  assert.throws(() => normalizeStaffProfileProposal({ ...valid, affiliations: [] }), TypeError);
  assert.throws(() => normalizeStaffProfileProposal({ ...valid, affiliations: Array(21).fill(valid.affiliations[0]) }), TypeError);
  assert.throws(() => normalizeStaffProfileProposal({
    ...valid, affiliations: [{ ...valid.affiliations[0], organizationReference: "../other" }]
  }), TypeError);
  assert.throws(() => normalizeStaffProfileProposal({
    ...valid, affiliations: [{ ...valid.affiliations[0], type: "owner" }]
  }), TypeError);
  assert.throws(() => normalizeStaffProfileProposal({
    ...valid, affiliations: [{ ...valid.affiliations[0], effectiveTo: "2026-08-31" }]
  }), TypeError);
});

test("new profiles cannot bypass draft status or inject tenant and credential data", () => {
  assert.throws(() => normalizeStaffProfileProposal({ ...valid, status: "active" }), TypeError);
  assert.throws(() => normalizeStaffProfileProposal({ ...valid, tenantId: "tenant-1" }), TypeError);
  assert.throws(() => normalizeStaffProfileProposal({ ...valid, passwordHash: "secret" }), TypeError);
  assert.throws(() => normalizeStaffProfileProposal(null), TypeError);
});

test("approval evidence requires a separate approver and authorization/audit references", () => {
  const approval = validateStaffProfileApproval({
    profileReference: "profile-001",
    requesterReference: "staff-1",
    approverReference: "staff-2",
    approvedAt: "2026-08-15",
    authorizationReference: "grant-77",
    auditReference: "audit-88"
  });
  assert.equal(approval.schemaVersion, 1);
  assert.equal(Object.isFrozen(approval), true);
  assert.throws(() => validateStaffProfileApproval({
    profileReference: "profile-001",
    requesterReference: "staff-1",
    approverReference: "staff-1",
    approvedAt: "2026-08-15",
    authorizationReference: "grant-77",
    auditReference: "audit-88"
  }), TypeError);
});

test("proposal and approval validators reject accessors without invoking them", () => {
  let invoked = false;
  const accessor = { ...valid };
  Object.defineProperty(accessor, "givenName", { enumerable: true, get() { invoked = true; return "Amina"; } });
  assert.throws(() => normalizeStaffProfileProposal(accessor), /accessor/);
  assert.equal(invoked, false);
  const approval = { profileReference: "profile-001", requesterReference: "staff-1", approverReference: "staff-2", approvedAt: "2026-08-15", authorizationReference: "grant-77", auditReference: "audit-88" };
  Object.defineProperty(approval, "approverReference", { enumerable: true, get() { invoked = true; return "staff-2"; } });
  assert.throws(() => validateStaffProfileApproval(approval), /accessor/);
  assert.equal(invoked, false);
});

test("proposal validator rejects symbol, hidden, inherited, sparse and accessor-backed nested values", () => {
  assert.throws(() => normalizeStaffProfileProposal({ ...valid, [Symbol("hidden")]: "value" }), /unsupported fields/);
  const hidden = { ...valid };
  Object.defineProperty(hidden, "tenantId", { value: "tenant-a", enumerable: false });
  assert.throws(() => normalizeStaffProfileProposal(hidden), /unsupported fields/);
  assert.throws(() => normalizeStaffProfileProposal(Object.assign(Object.create({ tenantId: "tenant-a" }), valid)), /plain object/);
  const sparse = valid.affiliations.slice(); sparse.length = 2;
  assert.throws(() => normalizeStaffProfileProposal({ ...valid, affiliations: sparse }), /dense/);
  const nested = { ...valid.affiliations[0] };
  Object.defineProperty(nested, "organizationReference", { enumerable: true, get() { throw new Error("must not run"); } });
  assert.throws(() => normalizeStaffProfileProposal({ ...valid, affiliations: [nested] }), /accessor/);
});
