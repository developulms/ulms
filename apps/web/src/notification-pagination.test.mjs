import test from "node:test";
import assert from "node:assert/strict";
import { isNotificationCursorCycle, mergeNotificationPage } from "./notification-pagination.mjs";

const row = notificationId => ({ notificationId, title: "Notice" });

test("merges distinct notification pages without losing order", () => {
  assert.deepEqual(mergeNotificationPage([row("a")], [row("b"), row("c")]), [row("a"), row("b"), row("c")]);
});

test("rejects duplicate identifiers within or across pages", () => {
  assert.throws(() => mergeNotificationPage([row("a")], [row("a")]), /NOTIFICATION_DUPLICATE_PAGE_ITEM/);
  assert.throws(() => mergeNotificationPage([], [row("a"), row("a")]), /NOTIFICATION_DUPLICATE_PAGE_ITEM/);
  assert.throws(() => mergeNotificationPage(null, []), TypeError);
});

test("detects repeated, cyclic and already-consumed cursors", () => {
  const consumed = new Set(["cursor-1"]);
  assert.equal(isNotificationCursorCycle(consumed, "cursor-2", "cursor-3"), false);
  assert.equal(isNotificationCursorCycle(consumed, "cursor-1", "cursor-2"), true);
  assert.equal(isNotificationCursorCycle(consumed, "cursor-2", "cursor-2"), true);
  assert.equal(isNotificationCursorCycle(consumed, "cursor-2", "cursor-1"), true);
  assert.equal(isNotificationCursorCycle(consumed, "", null), true);
});
