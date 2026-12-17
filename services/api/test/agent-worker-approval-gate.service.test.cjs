const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { AgentWorkerApprovalGateService } = require("../dist/agent/agent-worker-approval-gate.service");

function fixture() {
  const actionPayload = { courseId: "course-1", title: "Approved title" };
  const row = {
    _id: "11111111-1111-4111-8111-111111111111",
    tenantId: "tenant-a",
    requesterId: "requester",
    decidedBy: "reviewer",
    toolId: "academic.course.update",
    payloadDigest: createHash("sha256").update(JSON.stringify(actionPayload)).digest("hex"),
    actionPayload,
    status: "APPROVED",
    expiresAt: new Date(Date.now() + 60000)
  };
  const audits = [];
  const collection = {
    async findOne(filter) {
      return row._id === filter._id && row.tenantId === filter.tenantId &&
        row.toolId === filter.toolId && row.status === filter.status &&
        row.expiresAt > filter.expiresAt.$gt && row.consumedAt === undefined
        ? { ...row } : null;
    },
    async updateOne(filter, update) {
      if (row._id !== filter._id || row.tenantId !== filter.tenantId ||
          row.toolId !== filter.toolId || row.status !== filter.status ||
          row.payloadDigest !== filter.payloadDigest || row.expiresAt <= filter.expiresAt.$gt ||
          row.consumedAt !== undefined || row.decidedBy === row.requesterId) return { matchedCount: 0 };
      Object.assign(row, update.$set);
      return { matchedCount: 1 };
    }
  };
  const mongo = { db: { collection(name) { assert.equal(name, "agent_approvals"); return collection; } } };
  const worker = {
    require() { return { workerId: "agent-worker" }; },
    assertPermission(permission) {
      if (!["agent.execute", "audit.write"].includes(permission)) throw new Error("missing permission");
    }
  };
  const audit = { async append(...args) { audits.push(args); } };
  return { service: new AgentWorkerApprovalGateService(mongo, worker, audit), row, audits };
}

test("worker consumes a matching approved action exactly once and returns its persisted payload", async () => {
  const f = fixture();
  const payload = await f.service.consume(f.row._id, "tenant-a", "academic.course.update");
  assert.deepEqual(payload, { courseId: "course-1", title: "Approved title" });
  assert.equal(f.row.status, "CONSUMED");
  assert.equal(f.row.consumedBy, "agent-worker");
  await assert.rejects(f.service.consume(f.row._id, "tenant-a", "academic.course.update"), /unavailable, expired/);
});

test("worker approval gate rejects wrong tenant, wrong tool and invalid payload digest", async () => {
  const f = fixture();
  await assert.rejects(f.service.consume(f.row._id, "tenant-b", "academic.course.update"), /unavailable, expired/);
  await assert.rejects(f.service.consume(f.row._id, "tenant-a", "academic.course.delete"), /unavailable, expired/);
  f.row.payloadDigest = "f".repeat(64);
  await assert.rejects(f.service.consume(f.row._id, "tenant-a", "academic.course.update"), /integrity verification/);
  assert.equal(f.row.status, "APPROVED");
  assert.equal(f.audits.some(item => item[3] === "failed"), true);
});
