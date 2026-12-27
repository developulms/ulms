const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException } = require("@nestjs/common");
const { normalizeJobEnvelope, calculateRetryDelayMs } = require("../dist/system-workers/job-execution.policy");

const job = (overrides = {}) => ({
  jobId: "job-2026-001",
  jobType: "reports.generate",
  idempotencyKey: "report-tenant-a-001",
  payload: { reportId: "report-1", filters: { term: "2026-T1" } },
  retry: { maxAttempts: 5, baseDelayMs: 1000, maxDelayMs: 10000, multiplier: 2 },
  ...overrides
});

test("binds tenant identity from trusted server context and freezes a detached envelope", () => {
  const input = job();
  const value = normalizeJobEnvelope(input, "tenant-a");
  input.payload.filters.term = "mutated-after-normalization";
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

test("validates retry bounds and calculates capped exponential delays", () => {
  const value = normalizeJobEnvelope(job(), "tenant-a");
  assert.equal(calculateRetryDelayMs(1, value.retry), 1000);
  assert.equal(calculateRetryDelayMs(2, value.retry), 2000);
  assert.equal(calculateRetryDelayMs(4, value.retry), 8000);
  assert.throws(() => calculateRetryDelayMs(0, value.retry), BadRequestException);
  assert.throws(() => calculateRetryDelayMs(1, { ...value.retry, maxAttempts: 0 }), BadRequestException);
  assert.throws(() => normalizeJobEnvelope(job({
    retry: { maxAttempts: 100, baseDelayMs: 1, maxDelayMs: 1, multiplier: 0 }
  }), "tenant-a"), BadRequestException);
});


test("rejects accessor properties without invoking their getters", () => {
  let getterCalls = 0;
  const payload = {};
  Object.defineProperty(payload, "secret", {
    enumerable: true,
    get() {
      getterCalls += 1;
      return "should-not-run";
    }
  });
  assert.throws(() => normalizeJobEnvelope(job({ payload }), "tenant-a"), BadRequestException);
  assert.equal(getterCalls, 0);
});

test("rejects sparse arrays, accessor array entries and custom array properties", () => {
  const sparse = [];
  sparse.length = 1;
  assert.throws(() => normalizeJobEnvelope(job({ payload: { values: sparse } }), "tenant-a"), BadRequestException);

  let getterCalls = 0;
  const accessor = [];
  Object.defineProperty(accessor, "0", {
    enumerable: true,
    configurable: true,
    get() {
      getterCalls += 1;
      return "should-not-run";
    }
  });
  accessor.length = 1;
  assert.throws(() => normalizeJobEnvelope(job({ payload: { values: accessor } }), "tenant-a"), BadRequestException);
  assert.equal(getterCalls, 0);

  const custom = ["safe"];
  custom.extra = "not-json";
  assert.throws(() => normalizeJobEnvelope(job({ payload: { values: custom } }), "tenant-a"), BadRequestException);
});

test("rejects non-enumerable payload fields rather than silently omitting them", () => {
  const payload = {};
  Object.defineProperty(payload, "hidden", { value: "secret", enumerable: false });
  assert.throws(() => normalizeJobEnvelope(job({ payload }), "tenant-a"), BadRequestException);
});


test("rejects accessor properties on the envelope and retry policy without invoking getters", () => {
  let getterCalls = 0;
  const envelope = job();
  Object.defineProperty(envelope, "jobId", { enumerable: true, get() { getterCalls += 1; return "job-evil"; } });
  assert.throws(() => normalizeJobEnvelope(envelope, "tenant-a"), BadRequestException);
  const retryEnvelope = job();
  Object.defineProperty(retryEnvelope.retry, "maxAttempts", { enumerable: true, get() { getterCalls += 1; return 2; } });
  assert.throws(() => normalizeJobEnvelope(retryEnvelope, "tenant-a"), BadRequestException);
  assert.equal(getterCalls, 0);
});

test("rejects hidden, symbol and unknown envelope/retry properties", () => {
  const hidden = job();
  Object.defineProperty(hidden, "extra", { value: true, enumerable: false });
  assert.throws(() => normalizeJobEnvelope(hidden, "tenant-a"), BadRequestException);
  const symbol = job();
  symbol[Symbol("extra")] = true;
  assert.throws(() => normalizeJobEnvelope(symbol, "tenant-a"), BadRequestException);
  const retry = job();
  retry.retry.extra = true;
  assert.throws(() => normalizeJobEnvelope(retry, "tenant-a"), BadRequestException);
});

test("rejects proxy reflection failures at envelope, retry and nested payload boundaries", () => {
  const envelope = new Proxy(job(), { ownKeys() { throw new Error("blocked"); } });
  assert.throws(() => normalizeJobEnvelope(envelope, "tenant-a"), BadRequestException);
  const retry = job();
  retry.retry = new Proxy(retry.retry, { getPrototypeOf() { throw new Error("blocked"); } });
  assert.throws(() => normalizeJobEnvelope(retry, "tenant-a"), BadRequestException);
  const payload = job();
  payload.payload = new Proxy(payload.payload, { ownKeys() { throw new Error("blocked"); } });
  assert.throws(() => normalizeJobEnvelope(payload, "tenant-a"), BadRequestException);
});


test("rejects proxied arrays without invoking their property getters", () => {
  let lengthGetterCalls = 0;
  const values = new Proxy(["safe"], {
    get(target, property, receiver) {
      if (property === "length") lengthGetterCalls += 1;
      return Reflect.get(target, property, receiver);
    }
  });
  assert.throws(() => normalizeJobEnvelope(job({ payload: { values } }), "tenant-a"), BadRequestException);
  assert.equal(lengthGetterCalls, 0);
});


test("bounds object property counts before traversing job payload records", () => {
  const tooManyProperties = Object.fromEntries(
    Array.from({ length: 101 }, (_, index) => ["field" + index, true])
  );
  assert.throws(
    () => normalizeJobEnvelope(job({ payload: tooManyProperties }), "tenant-a"),
    BadRequestException
  );
});

test("rejects all proxy-backed payload records without invoking proxy traps", () => {
  let descriptorReads = 0;
  const payload = new Proxy({ safe: true }, {
    getOwnPropertyDescriptor(target, property) {
      descriptorReads += 1;
      return Reflect.getOwnPropertyDescriptor(target, property);
    },
    get() {
      throw new Error("caller getter must not run");
    }
  });
  assert.throws(() => normalizeJobEnvelope(job({ payload }), "tenant-a"), BadRequestException);
  assert.equal(descriptorReads, 0);

  const hostile = new Proxy({ safe: true }, {
    getOwnPropertyDescriptor() {
      throw new Error("descriptor trap");
    }
  });
  assert.throws(
    () => normalizeJobEnvelope(job({ payload: hostile }), "tenant-a"),
    BadRequestException
  );
});


test("bounds array item counts and aggregate payload node counts", () => {
  const tooManyItems = { values: Array.from({ length: 101 }, (_, index) => index) };
  assert.throws(() => normalizeJobEnvelope(job({ payload: tooManyItems }), "tenant-a"), BadRequestException);

  const branch = (depth) => depth === 0 ? true : ({ a: branch(depth - 1), b: branch(depth - 1), c: branch(depth - 1), d: branch(depth - 1) });
  assert.throws(() => normalizeJobEnvelope(job({ payload: { tree: branch(5) } }), "tenant-a"), BadRequestException);
});
