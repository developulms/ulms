const test = require("node:test");
const assert = require("node:assert/strict");
require("reflect-metadata");
const { OutboxModule } = require("../dist/events/outbox.module");
const { OutboxWriter } = require("../dist/events/outbox-writer");
const { OutboxDispatcher } = require("../dist/events/outbox.dispatcher");
const { OutboxRepository } = require("../dist/events/outbox.repository");
const { UnconfiguredOutboxTransport } = require("../dist/events/unconfigured-outbox-transport");

test("outbox dispatcher remains a private provider until worker security is implemented", () => {
  const providers = Reflect.getMetadata("providers", OutboxModule) ?? [];
  const exports = Reflect.getMetadata("exports", OutboxModule) ?? [];

  assert.ok(providers.includes(OutboxDispatcher));
  assert.ok(providers.includes(OutboxRepository));
  assert.ok(providers.includes(UnconfiguredOutboxTransport));
  assert.ok(exports.includes(OutboxWriter));
  assert.equal(exports.includes(OutboxDispatcher), false);
  assert.equal(exports.includes(OutboxRepository), false);
});
