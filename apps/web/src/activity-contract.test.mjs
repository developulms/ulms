import test from "node:test";
import assert from "node:assert/strict";
import { isActivityResponse } from "./activity-contract.mjs";

const item = {
  eventId: "evt-001", eventType: "academic.grade.recorded",
  aggregateType: "grade", aggregateId: "grade-001",
  occurredAt: "2026-12-16T10:00:00.000Z"
};
const valid = { items: [item], limit: 25, nextCursor: null };

test("accepts a bounded authenticated activity page with canonical timestamps", () => {
  assert.equal(isActivityResponse(valid), true);
  assert.equal(isActivityResponse({ items: [], limit: 1, nextCursor: "eyJldmVudElkIjoiZXZ0LTEifQ" }), true);
});

test("rejects malformed limits, cursors, duplicate events and oversized pages", () => {
  for (const candidate of [
    { ...valid, limit: 0 }, { ...valid, limit: 51 }, { ...valid, limit: 1.5 },
    { ...valid, nextCursor: "bad cursor" }, { ...valid, nextCursor: "x".repeat(513) },
    { ...valid, items: [item, item] }, { ...valid, items: [item, item], limit: 1 }
  ]) assert.equal(isActivityResponse(candidate), false);
});

test("rejects non-canonical dates and unsafe or empty identifiers", () => {
  for (const patch of [
    { occurredAt: "December 16, 2026" }, { occurredAt: "2026-12-16T10:00:00Z" },
    { eventId: " " }, { eventId: "evt\\n001" }, { eventType: "" },
    { aggregateType: "x".repeat(129) }, { aggregateId: " ../other-tenant" }
  ]) assert.equal(isActivityResponse({ ...valid, items: [{ ...item, ...patch }] }), false);
});

test("rejects non-object response envelopes and rows", () => {
  for (const candidate of [null, [], "activity", { ...valid, items: [null] }, { ...valid, items: [{}] }]) {
    assert.equal(isActivityResponse(candidate), false);
  }
});
