const test = require("node:test");
const assert = require("node:assert/strict");
const { assessLibraryFine } = require("../dist/library/library-fine-policy");

const valid = {
  loanId: "loan-001", itemId: "item-001", policyId: "fine-policy-01",
  dueAt: "2026-12-01T10:00:00.000Z",
  assessedAt: "2026-12-04T10:00:00.000Z",
  gracePeriodDays: 1, dailyRateMinor: 125, maximumFineMinor: 500,
  currency: "EUR"
};

test("assesses a capped immutable fine in integer minor units", () => {
  const fine = assessLibraryFine(valid);
  assert.equal(fine.overdueDays, 2);
  assert.equal(fine.amountMinor, 250);
  assert.equal(fine.currency, "EUR");
  assert.equal(fine.status, "assessed");
  assert.equal(Object.isFrozen(fine), true);
});

test("applies grace days and maximum fine cap", () => {
  assert.equal(assessLibraryFine({ ...valid, assessedAt: "2026-12-02T10:00:00.000Z" }).amountMinor, 0);
  assert.equal(assessLibraryFine({ ...valid, assessedAt: "2026-12-20T10:00:00.000Z" }).amountMinor, 500);
});

test("rejects caller-supplied tenant, patron, account and ledger fields", () => {
  for (const key of ["tenantId", "patronId", "studentId", "accountId", "ledgerEntryId", "status", "waivedBy"]) {
    assert.throws(() => assessLibraryFine({ ...valid, [key]: "untrusted" }), TypeError);
  }
});

test("rejects invalid identifiers, dates, currency and policy amounts", () => {
  assert.throws(() => assessLibraryFine({ ...valid, loanId: "../other" }), TypeError);
  assert.throws(() => assessLibraryFine({ ...valid, dueAt: "not-a-date" }), TypeError);
  assert.throws(() => assessLibraryFine({ ...valid, assessedAt: "2026-11-30T10:00:00Z" }), RangeError);
  assert.throws(() => assessLibraryFine({ ...valid, currency: "eur" }), TypeError);
  assert.throws(() => assessLibraryFine({ ...valid, currency: "ZZZ" }), TypeError);
  assert.throws(() => assessLibraryFine({ ...valid, gracePeriodDays: -1 }), RangeError);
  assert.throws(() => assessLibraryFine({ ...valid, dailyRateMinor: 0 }), RangeError);
  assert.throws(() => assessLibraryFine({ ...valid, maximumFineMinor: Number.MAX_SAFE_INTEGER + 1 }), RangeError);
});

test("rejects unsafe calculated totals and malformed payloads", () => {
  assert.throws(() => assessLibraryFine({ ...valid, dailyRateMinor: Number.MAX_SAFE_INTEGER, maximumFineMinor: Number.MAX_SAFE_INTEGER, assessedAt: "2027-01-01T10:00:00Z" }), RangeError);
  assert.throws(() => assessLibraryFine(null), TypeError);
  assert.throws(() => assessLibraryFine([]), TypeError);
  assert.throws(() => assessLibraryFine({ ...valid, unexpected: true }), TypeError);
});

test("accepts equivalent UTC instants with one- or two-digit fractional seconds", () => {
  const oneDigit = assessLibraryFine({ ...valid, dueAt: "2026-12-01T10:00:00.1Z", assessedAt: "2026-12-04T10:00:00.100Z" });
  const twoDigits = assessLibraryFine({ ...valid, dueAt: "2026-12-01T10:00:00.12Z", assessedAt: "2026-12-04T10:00:00.120Z" });
  assert.equal(oneDigit.dueAt, "2026-12-01T10:00:00.100Z");
  assert.equal(twoDigits.dueAt, "2026-12-01T10:00:00.120Z");
});


test("rejects non-enumerable required fields instead of silently ignoring them", () => {
  const hidden = { ...valid };
  Object.defineProperty(hidden, "loanId", { value: valid.loanId, enumerable: false });
  assert.throws(() => assessLibraryFine(hidden), TypeError);
});

test("rejects accessors without invoking caller-controlled getters", () => {
  let reads = 0;
  const accessor = { ...valid };
  Object.defineProperty(accessor, "dueAt", {
    enumerable: true,
    get() { reads += 1; return valid.dueAt; }
  });
  assert.throws(() => assessLibraryFine(accessor), TypeError);
  assert.equal(reads, 0);
});

test("rejects symbol keys and proxy-backed inputs", () => {
  const symbolInput = { ...valid, [Symbol("unexpected")]: "hidden" };
  assert.throws(() => assessLibraryFine(symbolInput), TypeError);
  const hostile = new Proxy({ ...valid }, {
    ownKeys() { throw new Error("blocked"); }
  });
  assert.throws(() => assessLibraryFine(hostile), TypeError);
});

test("rejects proxy descriptor spoofing before trusting property snapshots", () => {
  const hostile = new Proxy({ ...valid }, {
    getOwnPropertyDescriptor(target, key) {
      const descriptor = Reflect.getOwnPropertyDescriptor(target, key);
      if (key === "loanId" && descriptor) return { ...descriptor, value: "attacker-controlled" };
      return descriptor;
    }
  });
  assert.throws(() => assessLibraryFine(hostile), TypeError);
});

test("accepts a null-prototype record and returns a detached frozen assessment", () => {
  const nullPrototype = Object.assign(Object.create(null), valid);
  const result = assessLibraryFine(nullPrototype);
  assert.equal(result.loanId, valid.loanId);
  assert.equal(Object.isFrozen(result), true);
});
