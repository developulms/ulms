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
