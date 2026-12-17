const test = require("node:test");
const assert = require("node:assert/strict");
const { messageView } = require("../dist/agent/agent.types");

test("message view exposes only the current processing partial response, never the checkpoint object", () => {
  const message = {
    _id: "11111111-1111-4111-8111-111111111111",
    tenantId: "tenant-a",
    conversationId: "22222222-2222-4222-8222-222222222222",
    ownerId: "user-a",
    role: "user",
    content: "Please summarize this.",
    status: "processing",
    createdAt: new Date("2026-12-17T12:00:00.000Z"),
    executionCheckpoint: {
      version: 1,
      rounds: [],
      partialResponse: "The report shows a steady increase",
      updatedAt: new Date("2026-12-17T12:00:01.000Z")
    }
  };
  const view = messageView(message);
  assert.equal(view.streamingContent, "The report shows a steady increase");
  assert.equal("executionCheckpoint" in view, false);
  assert.equal("tenantId" in view, false);
  const received = messageView({ ...message, status: "received" });
  assert.equal("streamingContent" in received, false);
});
