export function mergeNotificationPage(existing, incoming) {
  if (!Array.isArray(existing) || !Array.isArray(incoming)) {
    throw new TypeError("Notification pages must be arrays.");
  }
  const seen = new Set(existing.map(item => item.notificationId));
  const merged = [...existing];
  for (const item of incoming) {
    if (!item || typeof item.notificationId !== "string" || seen.has(item.notificationId)) {
      throw new Error("NOTIFICATION_DUPLICATE_PAGE_ITEM");
    }
    seen.add(item.notificationId);
    merged.push(item);
  }
  return merged;
}

export function isNotificationCursorCycle(consumedCursors, requestedCursor, nextCursor) {
  if (!(consumedCursors instanceof Set) || typeof requestedCursor !== "string" || requestedCursor.length === 0) {
    return true;
  }
  return consumedCursors.has(requestedCursor) ||
    (nextCursor !== null && (typeof nextCursor !== "string" || nextCursor.length === 0 ||
      nextCursor === requestedCursor || consumedCursors.has(nextCursor)));
}
