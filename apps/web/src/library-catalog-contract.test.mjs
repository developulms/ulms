import test from "node:test";
import assert from "node:assert/strict";
import { isLibraryCatalogRecord, mergeConfirmedLibraryCatalogRecord } from "./library-catalog-contract.mjs";

const record = (overrides = {}) => ({
  _id: "catalog-2",
  tenantId: "tenant-a",
  accessionNumber: "LIB-0002",
  title: "Distributed Systems",
  creators: ["A. Author"],
  materialType: "book",
  subjects: ["Computing"],
  status: "active",
  createdAt: "2026-12-30T10:00:00.000Z",
  updatedAt: "2026-12-30T10:00:00.000Z",
  ...overrides
});

test("keeps a server-confirmed create visible when a catalogue refresh fails", () => {
  const created = record();
  const existing = record({ _id: "catalog-1", accessionNumber: "LIB-0001", title: "Existing" });
  assert.equal(isLibraryCatalogRecord(created), true);
  assert.deepEqual(mergeConfirmedLibraryCatalogRecord([existing], created), [created, existing]);
});

test("replaces a duplicate confirmed record instead of rendering it twice", () => {
  const stale = record({ title: "Stale title" });
  const confirmed = record({ title: "Server-confirmed title" });
  assert.deepEqual(mergeConfirmedLibraryCatalogRecord([stale], confirmed), [confirmed]);
});

test("rejects malformed records instead of adding unvalidated catalogue data", () => {
  assert.throws(() => mergeConfirmedLibraryCatalogRecord([], { _id: "bad" }), /LIBRARY_RECORD_INVALID/);
  assert.throws(() => mergeConfirmedLibraryCatalogRecord({}, record()), /LIBRARY_RECORD_INVALID/);
});
