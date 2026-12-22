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
