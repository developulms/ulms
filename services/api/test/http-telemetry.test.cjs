const test = require("node:test");
const assert = require("node:assert/strict");
const { createHttpTelemetryRecord } = require("../dist/observability/http-telemetry");
const { readFile } = require("node:fs/promises");
const path = require("node:path");

test("creates a bounded structured HTTP event with a validated W3C trace identifier", () => {
  const record = createHttpTelemetryRecord({
    correlationId: "request-123",
    traceparent: "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01",
    method: "GET",
    routeTemplate: "/api/academic/courses/:courseId",
    statusCode: 200,
    durationMs: 18.9,
    observedAt: "2026-12-21T03:00:00.000Z"
  });
  assert.equal(record.eventName, "ulms.http.request.completed");
  assert.equal(record.traceId, "4bf92f3577b34da6a3ce929d0e0e4736");
  assert.equal(record.durationMs, 18);
  assert.equal(record.outcome, "success");
  assert.equal(Object.isFrozen(record), true);
});

test("rejects malformed trace context and unsafe route templates", () => {
  const record = createHttpTelemetryRecord({
    correlationId: "request-1",
    traceparent: "00-00000000000000000000000000000000-00f067aa0ba902b7-01",
    method: "GET",
    routeTemplate: "/api/student/123?email=private@example.test",
    statusCode: 200,
    durationMs: 1
  });
  assert.equal(record.traceId, undefined);
  assert.equal(record.routeTemplate, "unmatched");
});

test("bounds untrusted numeric and identifier inputs", () => {
  const record = createHttpTelemetryRecord({
    correlationId: "bad\nvalue",
    method: "TRACE",
    routeTemplate: "/api/health",
    statusCode: 999,
    durationMs: -10
  });
  assert.notEqual(record.correlationId, "bad\nvalue");
  assert.equal(record.method, "UNKNOWN");
  assert.equal(record.statusCode, 500);
  assert.equal(record.durationMs, 0);
  assert.equal(record.outcome, "error");
});

test("records no request, identity, tenant or secret-bearing data", () => {
  const record = createHttpTelemetryRecord({
    correlationId: "request-2",
    method: "POST",
    routeTemplate: "/api/finance/payments",
    statusCode: 201,
    durationMs: 4,
    body: { password: "must-not-appear" },
    tenantId: "tenant-private",
    authorization: "Bearer secret",
    ip: "192.0.2.1",
    query: "student=private"
  });
  const serialized = JSON.stringify(record);
  for (const forbidden of ["password", "must-not-appear", "tenant-private", "Bearer", "192.0.2.1", "student=private"]) {
    assert.equal(serialized.includes(forbidden), false);
  }
  assert.deepEqual(Object.keys(record).sort(), [
    "correlationId", "durationMs", "eventName", "method", "observedAt",
    "outcome", "routeTemplate", "schemaVersion", "statusCode"
  ]);
});

test("marks client and server failures as error outcomes", () => {
  assert.equal(createHttpTelemetryRecord({ statusCode: 503 }).outcome, "error");
  assert.equal(createHttpTelemetryRecord({ statusCode: 404 }).outcome, "error");
  assert.equal(createHttpTelemetryRecord({ statusCode: 400, failed: true }).outcome, "error");
});


test("the Nest application registers telemetry as a global HTTP interceptor", async () => {
  const appModule = await readFile(path.join(__dirname, "../src/app.module.ts"), "utf8");
  assert.match(appModule, /provide:\s*APP_INTERCEPTOR/);
  assert.match(appModule, /useClass:\s*HttpTelemetryInterceptor/);
});
