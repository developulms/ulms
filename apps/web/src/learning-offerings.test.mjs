import test from "node:test";
import assert from "node:assert/strict";
import { learningOfferingLabel, parseActiveLearningOfferings } from "./learning-offerings.mjs";

const now = "2026-12-20T10:00:00.000Z";
const offering = (overrides = {}) => ({
  _id: "offering-001", tenantId: "tenant-001", code: "BIO-101-A", title: "Introduction to Biology",
  academicTermId: "term-2026-1", status: "active", createdAt: now, updatedAt: now, ...overrides
});

test("keeps only active offerings from a valid tenant-scoped response", () => {
  const result = parseActiveLearningOfferings({ items: [offering(), offering({ _id: "offering-002", status: "closed" })], limit: 100 });
  assert.equal(result.valid, true);
  assert.deepEqual(result.items.map(item => item._id), ["offering-001"]);
});

test("rejects malformed, duplicate or mixed-tenant offering responses", () => {
  assert.deepEqual(parseActiveLearningOfferings({ items: [{}], limit: 100 }), { valid: false, items: [] });
  assert.deepEqual(parseActiveLearningOfferings({ items: [offering(), offering({ _id: "offering-002", tenantId: "tenant-002" })], limit: 100 }), { valid: false, items: [] });
  assert.deepEqual(parseActiveLearningOfferings({ items: [offering(), offering()], limit: 100 }), { valid: false, items: [] });
});

test("labels offerings without trusting optional display fields", () => {
  assert.equal(learningOfferingLabel(offering()), "Introduction to Biology · term-2026-1 · offering-001");
  assert.equal(learningOfferingLabel(offering({ title: undefined, academicTermId: undefined })), "BIO-101-A · offering-001");
});
