const test = require("node:test");
const assert = require("node:assert/strict");
const { createHmac, randomUUID } = require("node:crypto");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AgentInternalToolService } = require("../dist/agent/agent-internal-tool.service");

const SECRET = "test-internal-agent-tool-secret-at-least-32-characters";
const messageId = "11111111-1111-4111-8111-111111111111";
const conversationId = "22222222-2222-4222-8222-222222222222";
const executionId = "33333333-3333-4333-8333-333333333333";

function fixture({ activeMembership = true, activeLease = true } = {}) {
  process.env.ULMS_AGENT_INTERNAL_TOOL_SECRET = SECRET;
  const tenantContext = new TenantContextService();
  const nonces = new Set();
  const queries = [];
  const calls = [];
  const collections = {
    forCollection(name) {
      return {
        async findOne(filter) {
          queries.push({ name, filter });
          if (name === "agent_messages") {
            return activeLease && filter._id === messageId &&
              filter.status === "processing" &&
              filter.executionId === executionId &&
              filter.leaseOwner === "agent-worker:lease-1" &&
              filter.leaseUntil?.$gt instanceof Date
              ? { _id: messageId } : null;
          }
          if (name === "agent_conversations") {
            return { _id: conversationId, status: "active" };
          }
          return null;
        },
        async insertOne(row) {
          if (nonces.has(row._id)) {
            const error = new Error("duplicate nonce");
            error.code = 11000;
            throw error;
          }
          nonces.add(row._id);
          calls.push({ collection: name, row });
        }
      };
    }
  };
  const identities = {
    async resolve(subjectId, tenantId) {
      if (!activeMembership) return null;
      return {
        subjectId,
        tenantIds: [tenantId],
        activeTenantId: tenantId,
        permissions: ["academic.course.read"],
        roles: ["staff"]
      };
    }
  };
  const tools = {
    listTools() { return [{ id: "academic.courses.list", sideEffect: false }]; },
    async execute(toolId, input) {
      calls.push({ toolId, input, context: tenantContext.require() });
      return { toolId, items: [{ code: "CS101" }], limit: 10 };
    }
  };
  const service = new AgentInternalToolService(identities, tenantContext, collections, tools);
  const envelope = {
    messageId,
    conversationId,
    tenantId: "tenant-a",
    subjectId: "staff-a",
    executionId,
    leaseOwner: "agent-worker:lease-1",
    toolCallId: "call-1",
    toolId: "academic.courses.list",
    input: { status: "active", limit: 10 }
  };
  function signed(method, path, body = "") {
    const timestamp = String(Date.now());
    const nonce = randomUUID();
    const signature = createHmac("sha256", SECRET)
      .update(timestamp + "\n" + nonce + "\n" + method + "\n" + path + "\n" + body, "utf8")
      .digest("hex");
    return { timestamp, nonce, signature };
  }
  return { service, envelope, signed, calls, queries, nonces, tenantContext };
}

test("internal tool execution verifies HMAC, current membership and the live message lease", async () => {
  const f = fixture();
  const body = JSON.stringify(f.envelope);
  const auth = f.signed("POST", "/agent/internal/tools/execute", body);
  const result = await f.service.execute(f.envelope, auth.timestamp, auth.nonce, auth.signature);
  assert.deepEqual(result, { toolId: "academic.courses.list", items: [{ code: "CS101" }], limit: 10 });
  assert.equal(f.queries[0].name, "agent_messages");
  assert.equal(f.calls[0].collection, "agent_tool_request_nonces");
  assert.equal(f.calls[1].toolId, "academic.courses.list");
  assert.equal(f.calls[1].context.tenantId, "tenant-a");
  assert.equal(f.calls[1].context.subjectId, "staff-a");
});

test("internal tool endpoint rejects invalid signatures, stale requests and reused nonces", async () => {
  const f = fixture();
  const body = JSON.stringify(f.envelope);
  const auth = f.signed("POST", "/agent/internal/tools/execute", body);
  await assert.rejects(f.service.execute(f.envelope, auth.timestamp, auth.nonce, "0".repeat(64)), /not authenticated/);
  const expired = { ...auth, timestamp: String(Date.now() - 60_000) };
  await assert.rejects(f.service.execute(f.envelope, expired.timestamp, expired.nonce, expired.signature), /not authenticated/);
  const first = await f.service.execute(f.envelope, auth.timestamp, auth.nonce, auth.signature);
  assert.ok(first);
  await assert.rejects(f.service.execute(f.envelope, auth.timestamp, auth.nonce, auth.signature), /already been used/);
});

test("internal tool endpoint denies a revoked membership and a stale worker execution lease", async () => {
  const membership = fixture({ activeMembership: false });
  const auth1 = membership.signed("POST", "/agent/internal/tools/execute", JSON.stringify(membership.envelope));
  await assert.rejects(
    membership.service.execute(membership.envelope, auth1.timestamp, auth1.nonce, auth1.signature),
    /active membership/
  );
  const lease = fixture({ activeLease: false });
  const auth2 = lease.signed("POST", "/agent/internal/tools/execute", JSON.stringify(lease.envelope));
  await assert.rejects(
    lease.service.execute(lease.envelope, auth2.timestamp, auth2.nonce, auth2.signature),
    /execution lease/
  );
});

test("internal tool discovery is HMAC protected", () => {
  const f = fixture();
  const auth = f.signed("GET", "/agent/internal/tools");
  assert.equal(f.service.listTools(auth.timestamp, auth.nonce, auth.signature)[0].id, "academic.courses.list");
  assert.throws(() => f.service.listTools(auth.timestamp, auth.nonce, "0".repeat(64)), /not authenticated/);
});
