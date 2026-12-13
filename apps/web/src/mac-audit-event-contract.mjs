const OUTCOMES = new Set(["SUCCESS", "DENIED", "FAILURE"]);
const isObject = value => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const optionalText = (value, max = 512) => value === undefined || value === null ||
  (typeof value === "string" && value.length <= max);

export function isMacAuditEventPage(value) {
  if (!isObject(value) || !Array.isArray(value.items) || value.items.length > 50 ||
      !(value.nextCursor === undefined || value.nextCursor === null ||
        (typeof value.nextCursor === "string" && value.nextCursor.length > 0 && value.nextCursor.length <= 512))) return false;
  const ids = new Set();
  return value.items.every(event => {
    if (!isObject(event) || typeof event.eventId !== "string" || event.eventId.length < 1 ||
        event.eventId.length > 128 || ids.has(event.eventId) ||
        typeof event.occurredAt !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(event.occurredAt) ||
        !Number.isFinite(Date.parse(event.occurredAt)) ||
        typeof event.action !== "string" || event.action.trim().length < 1 || event.action.length > 128 ||
        !OUTCOMES.has(event.outcome) || typeof event.integrityVerified !== "boolean" ||
        !optionalText(event.actorId, 128) || !optionalText(event.operation, 128) ||
        !optionalText(event.targetType, 128) || !optionalText(event.targetId, 256) ||
        !optionalText(event.reasonCode, 128) || !optionalText(event.requestId, 128)) return false;
    ids.add(event.eventId);
    return true;
  });
}
