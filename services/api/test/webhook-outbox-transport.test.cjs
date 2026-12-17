const test = require("node:test");
const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");
const { WebhookOutboxTransport } = require("../dist/events/webhook-outbox.transport");

const event = Object.freeze({
  _id: "event-123",
  tenantId: "tenant-1",
  eventType: "academic.course.created",
  schemaVersion: 1,
  aggregateType: "course",
  aggregateId: "course-1",
  payload: { courseId: "course-1" },
  status: "processing",
  attempts: 3,
  occurredAt: new Date("2026-01-01T00:00:00.000Z"),
  availableAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
  leaseOwner: "internal-worker-lease-secret",
  leaseUntil: new Date("2026-01-01T00:05:00.000Z"),
  lastError: "internal retry state"
});

function configure() {
  process.env.ULMS_OUTBOX_WEBHOOK_URL = "https://events.example.test/ulms";
  process.env.ULMS_OUTBOX_WEBHOOK_SECRET = "test-secret-with-at-least-32-bytes-long";
  process.env.ULMS_OUTBOX_WEBHOOK_TIMEOUT_MS = "5000";
}

function clearConfiguration() {
  delete process.env.ULMS_OUTBOX_WEBHOOK_URL;
  delete process.env.ULMS_OUTBOX_WEBHOOK_SECRET;
  delete process.env.ULMS_OUTBOX_WEBHOOK_TIMEOUT_MS;
}

test("webhook transport signs exact body and supplies stable idempotency key", async () => {
  const originalFetch = global.fetch;
  configure();
  let request;
  let responseCanceled = false;
  global.fetch = async (url, options) => {
    request = { url, options };
    return { ok: true, status: 202, body: { cancel: async () => { responseCanceled = true; } } };
  };
  try {
    const transport = new WebhookOutboxTransport();
    await transport.publish(event);
    assert.equal(request.url, process.env.ULMS_OUTBOX_WEBHOOK_URL);
    assert.equal(request.options.method, "POST");
    assert.equal(request.options.redirect, "error");
    assert.equal(request.options.headers["x-ulms-event-id"], event._id);
    const expected = createHmac("sha256", process.env.ULMS_OUTBOX_WEBHOOK_SECRET)
      .update(request.options.headers["x-ulms-timestamp"] + "." + request.options.body)
      .digest("hex");
    assert.equal(request.options.headers["x-ulms-signature"], "sha256=" + expected);
    const delivered = JSON.parse(request.options.body);
    assert.equal(delivered._id, event._id);
    assert.deepEqual(Object.keys(delivered), [
      "_id", "tenantId", "eventType", "schemaVersion",
      "aggregateType", "aggregateId", "payload", "occurredAt"
    ]);
    assert.equal(delivered.occurredAt, event.occurredAt.toISOString());
    assert.equal("status" in delivered, false);
    assert.equal("attempts" in delivered, false);
    assert.equal("availableAt" in delivered, false);
    assert.equal("updatedAt" in delivered, false);
    assert.equal("leaseOwner" in delivered, false);
    assert.equal("leaseUntil" in delivered, false);
    assert.equal("lastError" in delivered, false);
    assert.equal(responseCanceled, true);
  } finally {
    global.fetch = originalFetch;
    clearConfiguration();
  }
});

test("webhook transport rejects non-success provider responses for retry", async () => {
  const originalFetch = global.fetch;
  configure();
  let responseCanceled = false;
  global.fetch = async () => ({
    ok: false,
    status: 503,
    body: { cancel: async () => { responseCanceled = true; } }
  });
  try {
    const transport = new WebhookOutboxTransport();
    await assert.rejects(transport.publish(event), /HTTP 503/);
    assert.equal(responseCanceled, true);
  } finally {
    global.fetch = originalFetch;
    clearConfiguration();
  }
});

test("webhook transport validates configuration only when webhook delivery is requested", async () => {
  clearConfiguration();
  const transport = new WebhookOutboxTransport();
  await assert.rejects(transport.publish(event), /URL must be configured/);
  process.env.ULMS_OUTBOX_WEBHOOK_URL = "http://events.example.test";
  process.env.ULMS_OUTBOX_WEBHOOK_SECRET = "test-secret-with-at-least-32-bytes-long";
  await assert.rejects(transport.publish(event), /canonical HTTPS URL/);
  process.env.ULMS_OUTBOX_WEBHOOK_URL = "https://events.example.test";
  process.env.ULMS_OUTBOX_WEBHOOK_SECRET = "short";
  await assert.rejects(transport.publish(event), /32 and 4096/);
  clearConfiguration();
});

test("webhook transport never follows redirects", async () => {
  const originalFetch = global.fetch;
  configure();
  global.fetch = async (_url, options) => {
    assert.equal(options.redirect, "error");
    throw new Error("redirect blocked");
  };
  try {
    const transport = new WebhookOutboxTransport();
    await assert.rejects(transport.publish(event), /delivery failed or timed out/);
  } finally {
    global.fetch = originalFetch;
    clearConfiguration();
  }
});
