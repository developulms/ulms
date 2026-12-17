const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException } = require("@nestjs/common");
const { AgentUsageController } = require("../dist/agent/agent-usage.controller");

test("agent usage controller delegates bounded self-usage requests", async () => {
  const calls = [];
  const service = { async listMyUsage(limit) { calls.push(limit); return { recordCount: 0, items: [] }; } };
  const controller = new AgentUsageController(service);
  assert.deepEqual(await controller.listMine("25"), { recordCount: 0, items: [] });
  assert.deepEqual(calls, [25]);
  await controller.listMine();
  assert.deepEqual(calls, [25, undefined]);
});

test("agent usage controller rejects malformed limit query parameters", () => {
  const controller = new AgentUsageController({ async listMyUsage() { return {}; } });
  assert.throws(() => controller.listMine("0"), BadRequestException);
  assert.throws(() => controller.listMine("-1"), BadRequestException);
  assert.throws(() => controller.listMine("abc"), BadRequestException);
});
