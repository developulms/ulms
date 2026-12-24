const test = require("node:test");
const assert = require("node:assert/strict");
const { AgentAwareOutboxTransport } = require("../dist/agent/agent-aware-outbox.transport");

function event(eventType) {
  return {
    _id: "event-1",
    tenantId: "tenant-a",
    eventType,
    schemaVersion: 1,
    aggregateType: "agent_conversation",
    aggregateId: "conversation-1",
    payload: {},
    status: "processing",
    attempts: 1,
    occurredAt: new Date(),
    availableAt: new Date(),
    updatedAt: new Date()
  };
}

test("agent-aware outbox router handles agent events internally and delegates other events", async () => {
  const calls = [];
  const transport = new AgentAwareOutboxTransport(
    { async process(value) { calls.push(["agent", value.eventType]); } },
    { async publish(value) { calls.push(["webhook", value.eventType]); } },
    { require() {}, assertPermission() {} }
  );
  await transport.publish(event("agent.conversation.created"));
  await transport.publish(event("agent.message.received"));
  await transport.publish(event("tenant.activity.created"));
  assert.deepEqual(calls, [
    ["agent", "agent.message.received"],
    ["webhook", "tenant.activity.created"]
  ]);
});


test("agent execution permission is required only for agent-message events", async () => {
  const calls = [];
  const permissions = new Set(["outbox.dispatch", "audit.write"]);
  const context = {
    require() {},
    assertPermission(permission) {
      if (!permissions.has(permission)) throw new Error("permission denied: " + permission);
    }
  };
  const transport = new AgentAwareOutboxTransport(
    { async process(value) { calls.push(["agent", value.eventType]); } },
    { async publish(value) { calls.push(["webhook", value.eventType]); } },
    context
  );

  await transport.publish(event("tenant.activity.created"));
  await transport.publish(event("agent.conversation.created"));
  await assert.rejects(transport.publish(event("agent.message.received")), /agent.execute/);
  assert.deepEqual(calls, [["webhook", "tenant.activity.created"]]);

  permissions.add("agent.execute");
  await transport.publish(event("agent.message.received"));
  assert.deepEqual(calls, [["webhook", "tenant.activity.created"], ["agent", "agent.message.received"]]);
});
