const test = require("node:test");
const assert = require("node:assert/strict");
const { HealthController } = require("../dist/health.controller");
const { ServiceUnavailableException } = require("@nestjs/common");

test("readiness fails when MongoDB is unavailable", async () => {
  const controller = new HealthController({ ping: async () => false }, { isConfigured: () => true });
  await assert.rejects(controller.ready(), ServiceUnavailableException);
});

test("readiness fails closed while the trusted authentication provider is unconfigured", async () => {
  const controller = new HealthController({ ping: async () => true }, { isConfigured: () => false });
  await assert.rejects(controller.ready(), /trusted authentication provider is not configured/);
});

test("readiness succeeds only when database and trusted authentication are ready", async () => {
  const controller = new HealthController({ ping: async () => true }, { isConfigured: () => true });
  assert.deepEqual(await controller.ready(), {
    status: "ready",
    database: "connected",
    authentication: "configured"
  });
});

test("liveness remains independent of downstream readiness", () => {
  const controller = new HealthController({ ping: async () => false }, { isConfigured: () => false });
  assert.deepEqual(controller.live(), { status: "ok", service: "ulms-api" });
});
