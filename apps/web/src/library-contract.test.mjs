import test from "node:test";
import assert from "node:assert/strict";
import { isLibraryCatalogRecord, parseLibraryCatalogList } from "./library-contract.mjs";

const now = "2026-12-20T10:00:00.000Z";
const item = (overrides = {}) => ({
  _id: "record-001",
  tenantId: "tenant-001",
  accessionNumber: "LIB-0001",
  title: "Foundations of Biology",
  creators: ["A. Author"],
  materialType: "book",
  subjects: ["biology"],
  status: "active",
  createdBy: "staff-001",
  updatedBy: "staff-001",
  createdAt: now,
  updatedAt: now,
  ...overrides
});

test("validates a tenant-owned library catalog record", () => {
  assert.equal(isLibraryCatalogRecord(item()), true);
});

test("rejects malformed records and unknown fields", () => {
  assert.equal(isLibraryCatalogRecord(item({ tenantId: "" })), false);
  assert.equal(isLibraryCatalogRecord(item({ untrustedTenant: "tenant-002" })), false);
  assert.equal(isLibraryCatalogRecord(item({ materialType: "unknown" })), false);
});

test("returns only active records and rejects mixed-tenant result sets", () => {
  const result = parseLibraryCatalogList({
    items: [item(), item({ _id: "record-002", accessionNumber: "LIB-0002", status: "withdrawn" })],
    limit: 100
  });
  assert.equal(result.valid, true);
  assert.equal(result.tenantId, "tenant-001");
  assert.deepEqual(result.items.map(record => record._id), ["record-001"]);
  assert.deepEqual(parseLibraryCatalogList({
    items: [item(), item({ _id: "record-002", tenantId: "tenant-002" })],
    limit: 100
  }), { valid: false, items: [], tenantId: null });
});

test("rejects malformed list envelopes", () => {
  assert.deepEqual(parseLibraryCatalogList({ items: [item()], limit: 101 }), { valid: false, items: [], tenantId: null });
});
