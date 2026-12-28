const test = require("node:test");
const assert = require("node:assert/strict");
const { UnauthorizedException, ForbiddenException } = require("@nestjs/common");
const { OutboxWorkerService } = require("../dist/events/outbox-worker.service");
const { SystemWorkerContextService } = require("../dist/system-workers/system-worker-context.service");

function identity(overrides = {}) {
  const now = Date.now();
  return {
    workerId: "outbox-worker-1",
    audience: "ulms-system-worker",
    correlationId: "batch-correlation-1",
    issuedAt: now,
    expiresAt: now + 60_000,
    permissions: ["outbox.dispatch", "audit.write"],
    ...overrides
  };
}

function setup({ permissions, dispatch } = {}) {
  const workerContext = new SystemWorkerContextService({
    verify: async () => identity(permissions ? { permissions } : {})
  });
  const auditRecords = [];
  const audit = {
    append: async (...record) => { auditRecords.push(record); return "audit-id"; }
  };
  let dispatchCalls = 0;
  const dispatcher = {
    dispatchBatch: async (limit) => {
      dispatchCalls += 1;
      if (dispatch) return dispatch(limit);
      return { claimed: 2, published: 1, retried: 1, deadLettered: 0 };
    }
  };
  return {
    worker: new OutboxWorkerService(workerContext, audit, dispatcher),
    workerContext,
    auditRecords,
    get dispatchCalls() { return dispatchCalls; }
  };
}

test("outbox batch requires a verified worker and records started/succeeded audit events", async () => {
  const state = setup();
  const result = await state.worker.dispatchBatch("signed-worker-credential", 5);
  assert.deepEqual(result, { claimed: 2, published: 1, retried: 1, deadLettered: 0 });
  assert.equal(state.dispatchCalls, 1);
  assert.deepEqual(state.auditRecords, [
    ["outbox.dispatch", "outbox-batch", "batch-correlation-1", "started"],
    ["outbox.dispatch", "outbox-batch", "batch-correlation-1", "succeeded"]
  ]);
  assert.equal(state.workerContext.current(), undefined);
});

test("outbox batch rejects missing worker permission before audit or dispatch", async () => {
  const state = setup({ permissions: ["audit.write"] });
  await assert.rejects(
    state.worker.dispatchBatch("signed-worker-credential"),
    ForbiddenException
  );
  assert.equal(state.dispatchCalls, 0);
  assert.deepEqual(state.auditRecords, []);
});

test("outbox batch requires explicit audit.write permission before dispatch", async () => {
  const state = setup({ permissions: ["outbox.dispatch"] });
  await assert.rejects(
    state.worker.dispatchBatch("signed-worker-credential"),
    ForbiddenException
  );
  assert.equal(state.dispatchCalls, 0);
  assert.deepEqual(state.auditRecords, []);
});

test("outbox batch rejects unconfigured or invalid worker credentials", async () => {
  const state = setup();
  await assert.rejects(state.worker.dispatchBatch(" "), UnauthorizedException);
  assert.equal(state.dispatchCalls, 0);
  assert.deepEqual(state.auditRecords, []);
});

test("outbox dispatch failure records a failed audit event and preserves the operation error", async () => {
  const failure = new Error("transport failed");
  const state = setup({ dispatch: async () => { throw failure; } });
  await assert.rejects(
    state.worker.dispatchBatch("signed-worker-credential"),
    (error) => error === failure
  );
  assert.equal(state.dispatchCalls, 1);
  assert.deepEqual(state.auditRecords, [
    ["outbox.dispatch", "outbox-batch", "batch-correlation-1", "started"],
    ["outbox.dispatch", "outbox-batch", "batch-correlation-1", "failed"]
  ]);
});

test("outbox dispatch reports combined operation and audit failure without hiding either cause", async () => {
  const operationError = new Error("dispatch failed");
  const auditError = new Error("audit unavailable");
  const workerContext = new SystemWorkerContextService({ verify: async () => identity() });
  const audit = {
    append: async (_action, _type, _id, outcome) => {
      if (outcome === "failed") throw auditError;
    }
  };
  const dispatcher = { dispatchBatch: async () => { throw operationError; } };
  const worker = new OutboxWorkerService(workerContext, audit, dispatcher);

  await assert.rejects(
    worker.dispatchBatch("signed-worker-credential"),
    (error) => error instanceof AggregateError &&
      error.errors.includes(operationError) && error.errors.includes(auditError)
  );
});

test("outbox worker validates batch bounds before creating an audit record", async () => {
  const state = setup();
  await assert.rejects(state.worker.dispatchBatch("signed-worker-credential", 0), /between 1 and 100/);
  await assert.rejects(state.worker.dispatchBatch("signed-worker-credential", 101), /between 1 and 100/);
  assert.equal(state.dispatchCalls, 0);
  assert.deepEqual(state.auditRecords, []);
});

test("generic outbox batch requires dispatch and audit but not agent execution permission", async () => {
  const state = setup({ permissions: ["outbox.dispatch", "audit.write"] });
  const result = await state.worker.dispatchBatch("signed-worker-credential");
  assert.equal(result.published, 1);
  assert.equal(state.dispatchCalls, 1);
  assert.equal(state.auditRecords.length, 2);
});

test("outbox worker does not dispatch when the started audit record cannot be written", async () => {
  const auditError = new Error("audit store unavailable");
  const workerContext = new SystemWorkerContextService({ verify: async () => identity() });
  const audit = { append: async () => { throw auditError; } };
  let dispatchCalls = 0;
  const dispatcher = { dispatchBatch: async () => { dispatchCalls += 1; return { claimed: 0, published: 0, retried: 0, deadLettered: 0 }; } };
  const worker = new OutboxWorkerService(workerContext, audit, dispatcher);

  await assert.rejects(worker.dispatchBatch("signed-worker-credential"), error => error === auditError);
  assert.equal(dispatchCalls, 0);
  assert.equal(workerContext.current(), undefined);
});

test("outbox worker surfaces success-audit failure after dispatch without misreporting a successful audit", async () => {
  const auditError = new Error("success audit unavailable");
  const auditRecords = [];
  const workerContext = new SystemWorkerContextService({ verify: async () => identity() });
  const audit = {
    append: async (...record) => {
      auditRecords.push(record);
      if (record[3] === "succeeded") throw auditError;
    }
  };
  let dispatchCalls = 0;
  const dispatcher = {
    dispatchBatch: async () => {
      dispatchCalls += 1;
      return { claimed: 1, published: 1, retried: 0, deadLettered: 0 };
    }
  };
  const worker = new OutboxWorkerService(workerContext, audit, dispatcher);

  await assert.rejects(worker.dispatchBatch("signed-worker-credential"), error => error === auditError);
  assert.equal(dispatchCalls, 1);
  assert.deepEqual(auditRecords, [
    ["outbox.dispatch", "outbox-batch", "batch-correlation-1", "started"],
    ["outbox.dispatch", "outbox-batch", "batch-correlation-1", "succeeded"]
  ]);
  assert.equal(workerContext.current(), undefined);
});
