const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeStaffProfileCommand } = require("../dist/people/staff-profile-record-policy.js");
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


test("rejects non-enumerable and accessor-backed fields without reading accessors", () => {
  let invoked = false;
  const hidden = valid();
  Object.defineProperty(hidden, "workPhone", { value: "+1 514 555 0100", enumerable: false });
  assert.throws(() => normalizeStaffProfileCommand(hidden, "staff-001"), /accessor or non-enumerable/);
  const accessor = valid();
  Object.defineProperty(accessor, "workEmail", { enumerable: true, get() { invoked = true; return "ada@example.org"; } });
  assert.throws(() => normalizeStaffProfileCommand(accessor, "staff-001"), /accessor or non-enumerable/);
  assert.equal(invoked, false);
});

test("fails closed when hostile proxy reflection throws", () => {
  const hostile = new Proxy(valid(), { ownKeys() { throw new Error("reflection blocked"); } });
  assert.throws(() => normalizeStaffProfileCommand(hostile, "staff-001"), /safely readable plain object/);
});

test("uses descriptor snapshots and never invokes proxy property getters", () => {
  const target = valid();
  const proxy = new Proxy(target, {
    get(object, property, receiver) {
      if (property === "displayName") throw new Error("caller getter must not run");
      return Reflect.get(object, property, receiver);
    }
  });
  assert.equal(normalizeStaffProfileCommand(proxy, "staff-001").displayName, "Ada Lovelace");
});

test("fails closed on revoked proxy staff profile commands", () => {
  const revoked = Proxy.revocable(valid(), {});
  revoked.revoke();
  assert.throws(() => normalizeStaffProfileCommand(revoked.proxy, "staff-001"), /safely readable plain object/);
});
