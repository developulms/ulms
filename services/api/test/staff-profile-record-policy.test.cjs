const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeStaffProfileCommand } = require("../src/people/staff-profile-record-policy.mjs");
const valid = () => ({ displayName: "Ada Lovelace", preferredName: "Ada", workEmail: "ADA@EXAMPLE.ORG", workPhone: "+1 514 555 0100", jobTitle: "Professor", requestId: "request-001", expectedVersion: 0 });
test("normalizes staff profile data and preserves optimistic version", () => {
  assert.deepEqual(normalizeStaffProfileCommand(valid(), "staff-001"), { staffId:"staff-001", displayName:"Ada Lovelace", preferredName:"Ada", workEmail:"ada@example.org", workPhone:"+1 514 555 0100", jobTitle:"Professor", requestId:"request-001", expectedVersion:0 });
});
test("rejects unknown, symbol, inherited and non-plain command objects", () => {
  assert.throws(() => normalizeStaffProfileCommand({ ...valid(), tenantId:"tenant-other" }, "staff-001"), /unsupported fields/);
  assert.throws(() => normalizeStaffProfileCommand({ ...valid(), [Symbol("hidden")]: "x" }, "staff-001"), /unsupported fields/);
  assert.throws(() => normalizeStaffProfileCommand(Object.assign(Object.create({ tenantId:"tenant-other" }), valid()), "staff-001"), /plain object/);
});
test("rejects accessors without invoking getters", () => {
  let invoked = false; const value = valid();
  Object.defineProperty(value, "workEmail", { enumerable:true, get(){ invoked=true; return "ada@example.org"; } });
  assert.throws(() => normalizeStaffProfileCommand(value, "staff-001"), /accessor/);
  assert.equal(invoked, false);
});
test("rejects malformed identifiers, email, phone and optimistic versions", () => {
  assert.throws(() => normalizeStaffProfileCommand(valid(), "../staff"), /identifier/);
  assert.throws(() => normalizeStaffProfileCommand({ ...valid(), workEmail:"not-an-email" }, "staff-001"), /email/);
  assert.throws(() => normalizeStaffProfileCommand({ ...valid(), workPhone:"call me" }, "staff-001"), /phone/);
  assert.throws(() => normalizeStaffProfileCommand({ ...valid(), expectedVersion:-1 }, "staff-001"), /expectedVersion/);
});
test("allows nullable optional profile fields and rejects overlong data", () => {
  assert.equal(normalizeStaffProfileCommand({ ...valid(), preferredName:null, workEmail:null, workPhone:null, jobTitle:null }, "staff-001").preferredName, null);
  assert.throws(() => normalizeStaffProfileCommand({ ...valid(), displayName:"x".repeat(161) }, "staff-001"), /displayName/);
});
