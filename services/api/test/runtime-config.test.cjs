const test = require("node:test");
const assert = require("node:assert/strict");
const { readHost, readPort } = require("../dist/runtime-config");

test("API runtime config defaults to the documented port and all-interface host", () => {
  assert.equal(readPort(undefined), 3001);
  assert.equal(readPort(""), 3001);
  assert.equal(readHost(undefined), "0.0.0.0");
  assert.equal(readHost("  "), "0.0.0.0");
});

test("API runtime config accepts valid explicit port and host values", () => {
  assert.equal(readPort("8080"), 8080);
  assert.equal(readPort("1"), 1);
  assert.equal(readPort("65535"), 65535);
  assert.equal(readHost("127.0.0.1"), "127.0.0.1");
});

test("API runtime config fails closed for malformed or out-of-range ports", () => {
  for (const value of ["0", "65536", "-1", "+80", "3.5", "1e3", "0x50", "abc", " ", " 80 "]) {
    assert.throws(() => readPort(value), /PORT must be an integer between 1 and 65535/);
  }
});
