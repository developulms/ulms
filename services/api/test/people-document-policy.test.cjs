const test = require("node:test");
const assert = require("node:assert/strict");
const { createPeopleDocumentMetadata } = require("../dist/people/people-document-policy");

const valid = () => ({
  documentId: "doc-2026-001",
  subjectResourceId: "student-001",
  category: "qualification",
  accessScope: "subject_and_authorized_staff",
  originalFilename: "degree-certificate.pdf",
  mediaType: "application/pdf",
  sizeBytes: 1024,
  storageObjectKey: "opaqueObjectKey_0123456789",
  sha256: "a".repeat(64),
  retentionPolicyId: "student-records-v1",
  uploadedAt: "2026-12-20T10:00:00.000Z",
  retainUntil: "2036-12-20T10:00:00.000Z"
});

test("accepts bounded metadata and freezes the returned record", () => {
  const result = createPeopleDocumentMetadata(valid());
  assert.equal(result.schemaVersion, 1);
  assert.equal(Object.isFrozen(result), true);
  assert.equal(result.storageObjectKey, valid().storageObjectKey);
});

test("rejects path-bearing filenames and traversal-like names", () => {
  for (const originalFilename of ["../private.pdf", "folder\\file.pdf", ".", ".."]) {
    assert.throws(() => createPeopleDocumentMetadata({ ...valid(), originalFilename }));
  }
});

test("rejects unapproved media types and excessive sizes", () => {
  assert.throws(() => createPeopleDocumentMetadata({ ...valid(), mediaType: "text/html" }));
  assert.throws(() => createPeopleDocumentMetadata({ ...valid(), sizeBytes: 25 * 1024 * 1024 + 1 }));
  assert.throws(() => createPeopleDocumentMetadata({ ...valid(), sizeBytes: 1.5 }));
});

test("requires opaque storage keys and SHA-256 digests", () => {
  assert.throws(() => createPeopleDocumentMetadata({ ...valid(), storageObjectKey: "../bucket/file" }));
  assert.throws(() => createPeopleDocumentMetadata({ ...valid(), sha256: "not-a-digest" }));
});

test("requires explicit restrictive access and retention metadata", () => {
  assert.throws(() => createPeopleDocumentMetadata({ ...valid(), accessScope: "public" }));
  assert.throws(() => createPeopleDocumentMetadata({ ...valid(), retentionPolicyId: "" }));
  assert.throws(() => createPeopleDocumentMetadata({
    ...valid(), uploadedAt: "2026-12-20T10:00:00.000Z", retainUntil: "2026-12-19T10:00:00.000Z"
  }));
});

test("accepts valid UTC timestamps with or without zero milliseconds", () => {
  const result = createPeopleDocumentMetadata({
    ...valid(), uploadedAt: "2026-12-20T10:00:00Z", retainUntil: "2036-12-20T10:00:00Z"
  });
  assert.equal(result.uploadedAt, "2026-12-20T10:00:00Z");
});

test("rejects invalid identifiers, empty names and zero-byte objects", () => {
  assert.throws(() => createPeopleDocumentMetadata({ ...valid(), subjectResourceId: "../other-tenant" }));
  assert.throws(() => createPeopleDocumentMetadata({ ...valid(), originalFilename: "" }));
  assert.throws(() => createPeopleDocumentMetadata({ ...valid(), sizeBytes: 0 }));
});
