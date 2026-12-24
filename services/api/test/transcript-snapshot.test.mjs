import test from "node:test";
import assert from "node:assert/strict";
import { createTranscriptSnapshot, verifyTranscriptSnapshot } from "../src/records/transcript-snapshot.mjs";

const tenantId = "tenant-a";
const record = (overrides = {}) => ({
  sourceResultId: "result-1",
  courseOfferingId: "offering-1",
  courseCode: "BIO101",
  courseTitle: "Foundations of Biology",
  attempt: 1,
  credits: 3,
  gradeCode: "B+",
  gradeLabel: "Very good",
  finalizedAt: "2026-06-20T10:00:00.000Z",
  ...overrides
});
const input = (records = [record()]) => ({
  studentId: "student-a",
  transcriptRevision: 1,
  issuedAt: "2026-07-01T09:00:00.000Z",
  records
});

test("creates a tenant-bound immutable snapshot and verifies its digest", () => {
  const snapshot = createTranscriptSnapshot(input(), tenantId);
  assert.equal(snapshot.tenantId, tenantId);
  assert.equal(verifyTranscriptSnapshot(snapshot), true);
  assert.equal(snapshot.digest.length, 64);
  assert.equal(Object.isFrozen(snapshot), true);
  assert.equal(Object.isFrozen(snapshot.records), true);
  assert.equal(Object.isFrozen(snapshot.records[0]), true);
});

test("canonical ordering makes digest independent of input order", () => {
  const first = record();
  const second = record({ sourceResultId: "result-2", courseOfferingId: "offering-2", courseCode: "CHEM101" });
  assert.equal(
    createTranscriptSnapshot(input([first, second]), tenantId).digest,
    createTranscriptSnapshot(input([second, first]), tenantId).digest
  );
});

test("detects altered snapshot content and invalid digests", () => {
  const snapshot = createTranscriptSnapshot(input(), tenantId);
  assert.equal(verifyTranscriptSnapshot({ ...snapshot, studentId: "student-b" }), false);
  assert.equal(verifyTranscriptSnapshot({ ...snapshot, digest: "0".repeat(64) }), false);
  assert.equal(verifyTranscriptSnapshot({ ...snapshot, digestAlgorithm: "md5" }), false);
});

test("rejects duplicate source results and duplicate offering attempts", () => {
  assert.throws(() => createTranscriptSnapshot(input([record(), record()]), tenantId), /duplicate sourceResultId/);
  assert.throws(() => createTranscriptSnapshot(input([record(), record({ sourceResultId: "result-2" })]), tenantId), /duplicate course offering attempt/);
});

test("rejects untrusted tenant payload, unknown fields and accessors", () => {
  assert.throws(() => createTranscriptSnapshot({ ...input(), tenantId }, tenantId), /unsupported fields/);
  const accessor = input();
  Object.defineProperty(accessor.records[0], "credits", { get: () => 3, enumerable: true });
  assert.throws(() => createTranscriptSnapshot(accessor, tenantId), /accessor properties/);
  assert.throws(() => createTranscriptSnapshot(input(), "bad tenant"), /trustedTenantId/);
});

test("rejects invalid identity, revision, credits, dates and empty records", () => {
  assert.throws(() => createTranscriptSnapshot(input([]), tenantId), /non-empty array/);
  assert.throws(() => createTranscriptSnapshot({ ...input(), studentId: "" }, tenantId));
  assert.throws(() => createTranscriptSnapshot({ ...input(), transcriptRevision: 0 }, tenantId));
  assert.throws(() => createTranscriptSnapshot(input([record({ credits: 0 })]), tenantId));
  assert.throws(() => createTranscriptSnapshot(input([record({ credits: 1.2345 })]), tenantId));
  assert.throws(() => createTranscriptSnapshot(input([record({ finalizedAt: "not-a-date" })]), tenantId));
  assert.throws(() => createTranscriptSnapshot(input([record({ finalizedAt: "2026-02-30T10:00:00.000Z" })]), tenantId), /valid ISO-8601 timestamp/);
  assert.throws(() => createTranscriptSnapshot({ ...input(), issuedAt: "2026-07-01T09:00:00" }, tenantId));
});

test("produces stable digest for identical content", () => {
  assert.equal(createTranscriptSnapshot(input(), tenantId).digest, createTranscriptSnapshot(input(), tenantId).digest);
});


test("snapshots proxy-backed inputs without invoking caller get traps", () => {
  const originalRecord = record();
  const originalRecords = [new Proxy(originalRecord, {
    get() { throw new Error("record get trap must not run"); }
  })];
  const proxiedRecords = new Proxy(originalRecords, {
    get() { throw new Error("array get trap must not run"); }
  });
  const originalInput = input(proxiedRecords);
  const proxiedInput = new Proxy(originalInput, {
    get() { throw new Error("input get trap must not run"); }
  });

  const snapshot = createTranscriptSnapshot(proxiedInput, tenantId);
  assert.equal(verifyTranscriptSnapshot(snapshot), true);
  assert.equal(snapshot.records[0].courseCode, "BIO101");
});

test("copies descriptor values so later caller mutation cannot alter a transcript", () => {
  const sourceRecord = record();
  const source = input([sourceRecord]);
  const snapshot = createTranscriptSnapshot(source, tenantId);
  const digest = snapshot.digest;

  source.studentId = "student-other";
  source.issuedAt = "2026-08-01T09:00:00.000Z";
  sourceRecord.courseTitle = "Mutated after snapshot";
  source.records.push(record({ sourceResultId: "result-2", courseOfferingId: "offering-2" }));

  assert.equal(snapshot.studentId, "student-a");
  assert.equal(snapshot.records.length, 1);
  assert.equal(snapshot.records[0].courseTitle, "Foundations of Biology");
  assert.equal(snapshot.digest, digest);
  assert.equal(verifyTranscriptSnapshot(snapshot), true);
});

test("rejects sparse, decorated and accessor-backed record arrays without invoking getters", () => {
  assert.throws(() => createTranscriptSnapshot(input(new Array(1)), tenantId), /dense/);

  const decorated = [record()];
  decorated.extra = true;
  assert.throws(() => createTranscriptSnapshot(input(decorated), tenantId), /extra properties/);

  let invoked = false;
  const accessorRecords = [record()];
  Object.defineProperty(accessorRecords, "0", {
    enumerable: true,
    get() {
      invoked = true;
      return record();
    }
  });
  assert.throws(() => createTranscriptSnapshot(input(accessorRecords), tenantId), /data elements/);
  assert.equal(invoked, false);
});

test("fails closed on hostile proxy reflection for input, records and snapshot verification", () => {
  const base = input();
  const throwingPrototype = new Proxy(base, {
    getPrototypeOf() { throw new Error("prototype trap"); }
  });
  assert.throws(() => createTranscriptSnapshot(throwingPrototype, tenantId), /safely inspected/);

  const throwingKeys = new Proxy(base, {
    ownKeys() { throw new Error("ownKeys trap"); }
  });
  assert.throws(() => createTranscriptSnapshot(throwingKeys, tenantId), /safely inspected/);

  const throwingDescriptor = new Proxy(base, {
    getOwnPropertyDescriptor() { throw new Error("descriptor trap"); }
  });
  assert.throws(() => createTranscriptSnapshot(throwingDescriptor, tenantId), /safely inspected/);

  const throwingArray = new Proxy([record()], {
    ownKeys() { throw new Error("array ownKeys trap"); }
  });
  assert.throws(() => createTranscriptSnapshot(input(throwingArray), tenantId), /safely inspected/);
  assert.equal(verifyTranscriptSnapshot(throwingKeys), false);
});


test("rejects non-enumerable and symbol-keyed transcript fields", () => {
  const hidden = input();
  Object.defineProperty(hidden, "issuedAt", { value: hidden.issuedAt, enumerable: false });
  assert.throws(() => createTranscriptSnapshot(hidden, tenantId), /own enumerable data properties/);

  const symbolRecord = record();
  symbolRecord[Symbol("untrusted")] = "value";
  assert.throws(() => createTranscriptSnapshot(input([symbolRecord]), tenantId), /unsupported fields/);
});
