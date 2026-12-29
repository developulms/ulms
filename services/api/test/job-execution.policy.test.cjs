const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException } = require("@nestjs/common");
const {
  normalizeJobEnvelope,
  calculateRetryDelayMs
} = require("../dist/system-workers/job-execution.policy");

const job = (overrides = {}) => ({
  jobId: "job-2026-001",
  jobType: "reports.generate",
  idempotencyKey: "report-tenant-a-001",
  payload: { reportId: "report-1", filters: { term: "2026-T1" } },
  retry: { maxAttempts: 5, baseDelayMs: 1000, maxDelayMs: 10000, multiplier: 2 },
  ...overrides
});

test("binds tenant identity from trusted server context and freezes a deep snapshot", () => {
  const source = { reportId: "report-1", filters: { term: "2026-T1" } };
  const value = normalizeJobEnvelope(job({ payload: source }), "tenant-a");
  source.filters.term = "mutated";
  assert.equal(value.tenantId, "tenant-a");
  assert.equal(Object.isFrozen(value), true);
  assert.equal(Object.isFrozen(value.retry), true);
  assert.equal(Object.isFrozen(value.payload), true);
  assert.equal(Object.isFrozen(value.payload.filters), true);
  assert.equal(value.payload.filters.term, "2026-T1");
});

test("rejects caller-supplied tenant identifiers and missing trusted context", () => {
  assert.throws(() => normalizeJobEnvelope(job({ tenantId: "tenant-b" }), "tenant-a"), BadRequestException);
  assert.throws(() => normalizeJobEnvelope(job(), undefined), BadRequestException);
});

test("rejects malformed identifiers, unsupported job types and non-plain payloads", () => {
  assert.throws(() => normalizeJobEnvelope(job({ jobType: "../delete" }), "tenant-a"), BadRequestException);
  assert.throws(() => normalizeJobEnvelope(job({ jobId: "" }), "tenant-a"), BadRequestException);
  assert.throws(() => normalizeJobEnvelope(job({ payload: new Date() }), "tenant-a"), BadRequestException);
});

test("rejects unsafe JSON values, prototype keys, excessive depth and oversized payloads", () => {
  assert.throws(() => normalizeJobEnvelope(job({ payload: { amount: Number.NaN } }), "tenant-a"), BadRequestException);
  const dangerous = JSON.parse('{"__proto__":{"polluted":true}}');
  assert.throws(() => normalizeJobEnvelope(job({ payload: dangerous }), "tenant-a"), BadRequestException);
  let nested = {};
  for (let i = 0; i < 14; i += 1) nested = { child: nested };
  assert.throws(() => normalizeJobEnvelope(job({ payload: nested }), "tenant-a"), BadRequestException);
  assert.throws(() => normalizeJobEnvelope(job({ payload: { text: "x".repeat(70000) } }), "tenant-a"), BadRequestException);
});

test("rejects hidden, inherited, symbol and accessor-backed envelope or payload properties without invoking getters", () => {
  let invoked = false;
  const accessorPayload = {};
  Object.defineProperty(accessorPayload, "secret", { enumerable: true, get() { invoked = true; return "value"; } });
  assert.throws(() => normalizeJobEnvelope(job({ payload: accessorPayload }), "tenant-a"), BadRequestException);
  const hidden = { visible: true };
  Object.defineProperty(hidden, "hidden", { enumerable: false, value: true });
  assert.throws(() => normalizeJobEnvelope(job({ payload: hidden }), "tenant-a"), BadRequestException);
  const symbol = { visible: true, [Symbol("hidden")]: true };
  assert.throws(() => normalizeJobEnvelope(job({ payload: symbol }), "tenant-a"), BadRequestException);
  const inherited = Object.assign(Object.create({ tenantId: "tenant-b" }), { visible: true });
  assert.throws(() => normalizeJobEnvelope(job({ payload: inherited }), "tenant-a"), BadRequestException);
  assert.equal(invoked, false);
});

test("fails closed on hostile proxy reflection and never reads proxy properties", () => {
  const hostile = new Proxy({}, {
    ownKeys() { throw new Error("ownKeys trap"); },
    get() { throw new Error("get trap must not run"); }
  });
  assert.throws(() => normalizeJobEnvelope(job({ payload: hostile }), "tenant-a"), BadRequestException);
  const descriptorTrap = new Proxy({ safe: true }, {
    getOwnPropertyDescriptor() { throw new Error("descriptor trap"); },
    get() { throw new Error("get trap must not run"); }
  });
  assert.throws(() => normalizeJobEnvelope(job({ payload: descriptorTrap }), "tenant-a"), BadRequestException);
  const envelopeTrap = new Proxy(job(), {
    ownKeys() { throw new Error("envelope ownKeys trap"); }
  });
  assert.throws(() => normalizeJobEnvelope(envelopeTrap, "tenant-a"), BadRequestException);
});

test("rejects sparse, accessor-backed and extended arrays and snapshots valid nested arrays", () => {
  const sparse = [];
  sparse[1] = "value";
  assert.throws(() => normalizeJobEnvelope(job({ payload: { items: sparse } }), "tenant-a"), BadRequestException);
  const extended = ["value"];
  extended.extra = true;
  assert.throws(() => normalizeJobEnvelope(job({ payload: { items: extended } }), "tenant-a"), BadRequestException);
  let invoked = false;
  const accessor = [];
  Object.defineProperty(accessor, "0", { enumerable: true, configurable: true, get() { invoked = true; return "value"; } });
  assert.throws(() => normalizeJobEnvelope(job({ payload: { items: accessor } }), "tenant-a"), BadRequestException);
  assert.equal(invoked, false);
  const value = normalizeJobEnvelope(job({ payload: { items: ["a", { value: "b" }] } }), "tenant-a");
  assert.equal(Object.isFrozen(value.payload.items), true);
  assert.equal(Object.isFrozen(value.payload.items[1]), true);
});

test("validates retry bounds and calculates capped exponential delays", () => {
  const value = normalizeJobEnvelope(job(), "tenant-a");
  assert.equal(calculateRetryDelayMs(1, value.retry), 1000);
  assert.equal(calculateRetryDelayMs(2, value.retry), 2000);
  assert.equal(calculateRetryDelayMs(5 - 1, value.retry), 8000);
  assert.throws(() => calculateRetryDelayMs(0, value.retry), BadRequestException);
  assert.throws(() => calculateRetryDelayMs(1, { ...value.retry, maxDelayMs: Number.POSITIVE_INFINITY }), BadRequestException);
  assert.throws(() => calculateRetryDelayMs(1, { ...value.retry, multiplier: 0 }), BadRequestException);
  assert.throws(() => normalizeJobEnvelope(job({
    retry: { maxAttempts: 100, baseDelayMs: 1, maxDelayMs: 1, multiplier: 0 }
  }), "tenant-a"), BadRequestException);
});


test("bounds array items, object properties, total payload nodes and aggregate text before serialization", () => {
  assert.throws(() => normalizeJobEnvelope(job({ payload: { items: Array.from({ length: 101 }, (_, index) => index) } }), "tenant-a"), BadRequestException);
  const tooManyProperties = Object.fromEntries(Array.from({ length: 101 }, (_, index) => ["field" + index, true]));
  assert.throws(() => normalizeJobEnvelope(job({ payload: tooManyProperties }), "tenant-a"), BadRequestException);
  const tooManyNodes = { groups: Array.from({ length: 5 }, () => Object.fromEntries(Array.from({ length: 100 }, (_, index) => ["f" + index, true]))) };
  assert.throws(() => normalizeJobEnvelope(job({ payload: tooManyNodes }), "tenant-a"), BadRequestException);
  assert.throws(() => normalizeJobEnvelope(job({ payload: { first: "a".repeat(40000), second: "b".repeat(30000) } }), "tenant-a"), BadRequestException);
});

test("rejects proxy descriptor spoofing for job envelopes and nested payload arrays", () => {
  const spoofedEnvelope = new Proxy(job(), {
    getPrototypeOf() { return Object.prototype; },
    ownKeys(target) { return Reflect.ownKeys(target); },
    getOwnPropertyDescriptor(target, key) {
      const descriptor = Reflect.getOwnPropertyDescriptor(target, key);
      if (key === "jobId" && descriptor) return { ...descriptor, value: "attacker-job" };
      return descriptor;
    }
  });
  assert.throws(() => normalizeJobEnvelope(spoofedEnvelope, "tenant-a"), BadRequestException);
  const spoofedArray = new Proxy(["safe"], {
    getPrototypeOf() { return Array.prototype; },
    ownKeys(target) { return Reflect.ownKeys(target); },
    getOwnPropertyDescriptor(target, key) {
      const descriptor = Reflect.getOwnPropertyDescriptor(target, key);
      if (key === "0" && descriptor) return { ...descriptor, value: "attacker-value" };
      return descriptor;
    }
  });
  assert.throws(() => normalizeJobEnvelope(job({ payload: { items: spoofedArray } }), "tenant-a"), BadRequestException);
});
