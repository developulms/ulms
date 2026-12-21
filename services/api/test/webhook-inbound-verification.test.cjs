const test = require("node:test");
const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");
const { verifyInboundWebhook } = require("../dist/events/webhook-inbound-verification");

const secret = "test-secret-with-at-least-32-bytes-long";
const nowMs = 1_798_000_000_000;
const envelope = {
  _id: "event-abc-123", tenantId: "tenant-1", eventType: "academic.course.created",
  schemaVersion: 1, aggregateType: "course", aggregateId: "course-1",
  payload: { courseId: "course-1", nested: { ids: ["a", "b"] } },
  occurredAt: "2026-12-20T10:00:00.000Z"
};
function request(body = JSON.stringify(envelope), timestamp = String(Math.floor(nowMs / 1000))) {
  const signature = createHmac("sha256", secret).update(timestamp + "." + body).digest("hex");
  return {
    body,
    headers: {
      "x-ulms-event-id": envelope._id, "x-ulms-event-type": envelope.eventType,
      "x-ulms-timestamp": timestamp, "x-ulms-signature": "sha256=" + signature
    }
  };
}

test("verifies HMAC over exact raw bytes before returning an immutable event", () => {
  const req = request();
  const verified = verifyInboundWebhook(Buffer.from(req.body), req.headers, secret, nowMs);
  assert.equal(verified.eventId, envelope._id);
  assert.equal(verified.tenantId, envelope.tenantId);
  assert.equal(Object.isFrozen(verified), true);
  assert.equal(Object.isFrozen(verified.payload.nested.ids), true);
});

test("rejects altered body, invalid signature and missing or duplicate headers", () => {
  const req = request();
  assert.throws(() => verifyInboundWebhook(req.body + " ", req.headers, secret, nowMs), /signature/);
  assert.throws(() => verifyInboundWebhook(req.body, { ...req.headers, "x-ulms-signature": "sha256=" + "0".repeat(64) }, secret, nowMs), /signature/);
  assert.throws(() => verifyInboundWebhook(req.body, { ...req.headers, "x-ulms-timestamp": ["1", "2"] }, secret, nowMs));
  assert.throws(() => verifyInboundWebhook(req.body, { ...req.headers, "x-ulms-signature": undefined }, secret, nowMs));
  assert.throws(() => verifyInboundWebhook(req.body, { ...req.headers, "X-ULMS-SIGNATURE": req.headers["x-ulms-signature"] }, secret, nowMs));
});

test("rejects stale timestamps and invalid verifier settings", () => {
  const stale = request(undefined, String(Math.floor(nowMs / 1000) - 301));
  assert.throws(() => verifyInboundWebhook(stale.body, stale.headers, secret, nowMs), /replay window/);
  const req = request();
  assert.throws(() => verifyInboundWebhook(req.body, req.headers, "short", nowMs), /secret/);
  assert.throws(() => verifyInboundWebhook(req.body, req.headers, secret, nowMs, 0), /clock/);
});

test("rejects header/body identity mismatch and unsupported envelope fields", () => {
  const req = request(JSON.stringify({ ...envelope, tenantId: "tenant-2" }));
  assert.throws(() => verifyInboundWebhook(req.body, { ...req.headers, "x-ulms-event-id": "different-event" }, secret, nowMs), /consistency/);
  const extra = request(JSON.stringify({ ...envelope, attempts: 4 }));
  assert.throws(() => verifyInboundWebhook(extra.body, extra.headers, secret, nowMs), /unsupported fields/);
});

test("rejects invalid event schema, invalid UTF-8 and oversized payload", () => {
  const invalid = request(JSON.stringify({ ...envelope, schemaVersion: 0 }));
  assert.throws(() => verifyInboundWebhook(invalid.body, invalid.headers, secret, nowMs), /schema/);
  const large = request("x".repeat(300 * 1024 + 1));
  assert.throws(() => verifyInboundWebhook(large.body, large.headers, secret, nowMs), /300 KiB/);
  const invalidUtf8 = Buffer.from([0xff, 0xfe, 0xfd]);
  const timestamp = String(Math.floor(nowMs / 1000));
  const signature = createHmac("sha256", secret).update(timestamp + ".").update(invalidUtf8).digest("hex");
  assert.throws(() => verifyInboundWebhook(invalidUtf8, {
    "x-ulms-event-id": envelope._id, "x-ulms-event-type": envelope.eventType,
    "x-ulms-timestamp": timestamp, "x-ulms-signature": "sha256=" + signature
  }, secret, nowMs), /UTF-8 JSON/);
});

test("rejects deeply nested payloads", () => {
  let payload = {};
  let current = payload;
  for (let i = 0; i < 34; i++) { current.next = {}; current = current.next; }
  const req = request(JSON.stringify({ ...envelope, payload }));
  assert.throws(() => verifyInboundWebhook(req.body, req.headers, secret, nowMs), /nesting/);
});
