const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { AgentWorkerApprovalGateService } = require("../dist/agent/agent-worker-approval-gate.service");

function fixture({ failSuccessAudit = false } = {}) {
  const actionPayload = { courseId: "course-1", title: "Approved title", options: { tags: ["approved"] } };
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
  const receipts = new Set();
  const collection = {
    async findOne(filter) {
      return row._id === filter._id && row.tenantId === filter.tenantId &&
        row.toolId === filter.toolId && row.status === filter.status &&
        row.expiresAt > filter.expiresAt.$gt && row.consumedAt === undefined
        ? { ...row } : null;
    },
  };
  const consumptionCollection = {
    async insertOne(receipt) {
      if (receipts.has(receipt._id)) {
        const error = new Error("duplicate key");
        error.code = 11000;
        throw error;
      }
      receipts.add(receipt._id);
    }
  };
  // Model MongoDB's serializable unique-key outcome for concurrent
  // transactions: one transaction commits the receipt before the other
  // attempts its insert. Roll back both receipt and audit writes on failure.
  let transactionTail = Promise.resolve();
  const mongo = {
    db: { collection(name) {
      if (name === "agent_approvals") return collection;
      if (name === "agent_approval_consumptions") return consumptionCollection;
      throw new Error("unexpected collection");
    } },
    async withTransaction(operation) {
      let release;
      const previous = transactionTail;
      transactionTail = new Promise(resolve => { release = resolve; });
      await previous;
      const before = new Set(receipts);
      const auditCountBefore = audits.length;
      try {
        return await operation({});
      } catch (error) {
        receipts.clear();
        for (const id of before) receipts.add(id);
        audits.length = auditCountBefore;
        throw error;
      } finally {
        release();
      }
    }
  };
  const worker = {
    require() { return { workerId: "agent-worker" }; },
    assertPermission(permission) {
      if (!["agent.execute", "audit.write"].includes(permission)) throw new Error("missing permission");
    }
  };
  const audit = {
    async append(...args) {
      audits.push(args);
      if (failSuccessAudit && args[3] === "succeeded") throw new Error("audit store unavailable");
    }
  };
  return { service: new AgentWorkerApprovalGateService(mongo, worker, audit), row, audits, receipts };
}

test("worker consumes a matching approved action exactly once and returns its persisted payload", async () => {
  const f = fixture();
  const payload = await f.service.consume(f.row._id, "tenant-a", "academic.course.update");
  assert.deepEqual(payload, { courseId: "course-1", title: "Approved title", options: { tags: ["approved"] } });
  assert.equal(Object.isFrozen(payload), true);
  assert.equal(Object.isFrozen(payload.options), true);
  assert.equal(Object.isFrozen(payload.options.tags), true);
  assert.equal(Reflect.set(payload.options, "tags", []), false);
  assert.equal(Reflect.set(payload.options.tags, "0", "tampered"), false);
  assert.equal(f.row.status, "APPROVED");
  assert.equal(f.receipts.has(f.row._id), true);
  await assert.rejects(f.service.consume(f.row._id, "tenant-a", "academic.course.update"), /already been consumed/);
});


test("concurrent worker consumption admits exactly one execution for an approval", async () => {
  const f = fixture();
  const outcomes = await Promise.allSettled([
    f.service.consume(f.row._id, "tenant-a", "academic.course.update"),
    f.service.consume(f.row._id, "tenant-a", "academic.course.update")
  ]);
  assert.equal(outcomes.filter(item => item.status === "fulfilled").length, 1);
  assert.equal(outcomes.filter(item => item.status === "rejected").length, 1);
  const rejection = outcomes.find(item => item.status === "rejected");
  assert.match(rejection.reason.message, /already been consumed/);
  assert.equal(f.receipts.size, 1);
  assert.equal(f.audits.filter(item => item[3] === "succeeded").length, 1);
});

test("worker approval gate rejects wrong tenant, wrong tool and invalid payload digest", async () => {
  const f = fixture();
  await assert.rejects(f.service.consume(f.row._id, "tenant-b", "academic.course.update"), /unavailable, expired/);
  await assert.rejects(f.service.consume(f.row._id, "tenant-a", "academic.course.delete"), /unavailable, expired/);
  f.row.payloadDigest = "f".repeat(64);
  await assert.rejects(f.service.consume(f.row._id, "tenant-a", "academic.course.update"), /integrity verification/);
  assert.equal(f.row.status, "APPROVED");
  assert.equal(f.receipts.size, 0);
  assert.equal(f.audits.some(item => item[3] === "failed"), true);
});

test("failed success-audit persistence rolls back the one-time consumption receipt", async () => {
  const f = fixture({ failSuccessAudit: true });
  await assert.rejects(
    f.service.consume(f.row._id, "tenant-a", "academic.course.update"),
    /audit store unavailable/
  );
  assert.equal(f.receipts.size, 0);
  assert.equal(f.audits.filter(item => item[3] === "succeeded").length, 0);
  assert.equal(f.audits.at(-1)[3], "failed");
});
