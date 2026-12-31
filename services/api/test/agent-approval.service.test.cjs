const test = require("node:test");
const assert = require("node:assert/strict");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AuthorizationService } = require("../dist/authorization/authorization.service");
const { AgentApprovalService } = require("../dist/agent/agent-approval.service");

function matches(row, filter) {
  for (const [key, expected] of Object.entries(filter)) {
    const actual = row[key];
    if (expected && typeof expected === "object" && !(expected instanceof Date)) {
      if (expected.$gt && !(actual > expected.$gt)) return false;
      if (expected.$lte && !(actual <= expected.$lte)) return false;
      if (expected.$ne !== undefined && actual === expected.$ne) return false;
    } else if (actual !== expected) return false;
  }
  return true;
}

class MemoryCollection {
  constructor(rows = []) { this.rows = rows; }
  async findOne(filter) { return this.rows.find(row => matches(row, filter)) ?? null; }
  async insertOne(row) { this.rows.push({ ...row }); return { acknowledged: true }; }
  async updateOne(filter, update) {
    const row = this.rows.find(item => matches(item, filter));
    if (!row) return { matchedCount: 0 };
    Object.assign(row, update.$set ?? {});
    return { matchedCount: 1 };
  }
  async updateMany(filter, update) {
    let matchedCount = 0;
    for (const row of this.rows) {
      if (matches(row, filter)) {
        Object.assign(row, update.$set ?? {});
        matchedCount += 1;
      }
    }
    return { matchedCount };
  }
  find(filter) {
    let rows = this.rows.filter(row => matches(row, filter));
    const cursor = {
      sort(spec) {
        const [[key, direction]] = Object.entries(spec);
        rows = [...rows].sort((a, b) => direction < 0
          ? new Date(b[key]).getTime() - new Date(a[key]).getTime()
          : new Date(a[key]).getTime() - new Date(b[key]).getTime());
        return cursor;
      },
      limit(count) { rows = rows.slice(0, count); return cursor; },
      async toArray() { return rows; }
    };
    return cursor;
  }
}

function fixture() {
  const approvals = new MemoryCollection();
  const conversations = new MemoryCollection([{
    _id: "22222222-2222-4222-8222-222222222222",
    tenantId: "tenant-a",
    ownerId: "requester",
    status: "active"
  }]);
  const context = new TenantContextService();
  const events = [];
  const collections = {
    forCollection(name) {
      if (name === "agent_approvals") return approvals;
      if (name === "agent_conversations") return conversations;
      throw new Error("unexpected collection");
    }
  };
  const mongo = { async withTransaction(operation) { return operation({}); } };
  const outbox = { async append(event) { events.push(event); } };
  const authorization = new AuthorizationService(context);
  const registry = { isApprovalRequired(toolId) { return ["academic.course.update", "learning.assignment.create_draft"].includes(toolId); } };
  const learning = { async createAssignmentWithinTransaction(input, session) {
    const current = context.require();
    authorization.assertCurrentAllowed(
      { type: "course-offering", id: input.courseOfferingId, tenantId: current.tenantId },
      "learning.assignment.manage",
      { requiredPermissions: ["learning.assignment.manage"] }
    );
    return { _id: "assignment-created-1", courseOfferingId: input.courseOfferingId, title: input.title, status: "draft", sessionProvided: !!session };
  } };
  const service = new AgentApprovalService(context, collections, mongo, outbox, authorization, registry, learning);
  const run = (subjectId, permissions, mfaVerified, operation) => context.run({
    tenantId: "tenant-a",
    subjectId,
    principal: {
      subjectId,
      tenantIds: ["tenant-a"],
      roles: ["staff"],
      permissions,
      mfaVerified
    }
  }, operation);
  return { service, approvals, events, run };
}


test("approved draft assignment executes once for its requester in the approved transaction", async () => {
  const f = fixture();
  const requested = await f.run("requester", ["agent.approval.request"], false, () =>
    f.service.request({
      conversationId: "22222222-2222-4222-8222-222222222222",
      toolId: "learning.assignment.create_draft",
      summary: "Create a draft assignment for course offering CS101",
      arguments: {
        courseOfferingId: "offering-1",
        title: "Introduction to Algorithms",
        instructions: "Prepare a short explanation of algorithmic complexity."
      }
    })
  );
  assert.deepEqual(requested.actionPreview, {
    courseOfferingId: "offering-1",
    title: "Introduction to Algorithms",
    instructions: "Prepare a short explanation of algorithmic complexity."
  });
  await f.run("reviewer", ["agent.approval.review"], true, () =>
    f.service.decide(requested.id, "APPROVED", "Approved as an unpublished draft")
  );
  const result = await f.run("requester", ["agent.approval.request", "learning.assignment.manage"], true, () =>
    f.service.execute(requested.id)
  );
  assert.equal(result.status, "EXECUTED");
  assert.equal(result.executedResourceId, "assignment-created-1");
  assert.equal(result.action.status, "draft");
  assert.equal(result.action.sessionProvided, true);
  assert.equal(f.approvals.rows[0].status, "EXECUTED");
  assert.equal(f.events.at(-1).eventType, "agent.approval.executed");
  assert.equal(f.events.at(-1).payload.reviewerId, "reviewer");
  await assert.rejects(
    f.run("requester", ["agent.approval.request", "learning.assignment.manage"], false, () =>
      f.service.execute(requested.id)
    ),
    /unavailable, expired, or already executed/
  );
});

test("approved draft assignment execution is requester-only and rechecks current permission", async () => {
  const f = fixture();
  const requested = await f.run("requester", ["agent.approval.request"], false, () =>
    f.service.request({
      conversationId: "22222222-2222-4222-8222-222222222222",
      toolId: "learning.assignment.create_draft",
      summary: "Create a draft assignment",
      arguments: { courseOfferingId: "offering-1", title: "Assignment One", instructions: "Complete the task." }
    })
  );
  await f.run("reviewer", ["agent.approval.review"], true, () => f.service.decide(requested.id, "APPROVED"));
  await assert.rejects(
    f.run("different-requester", ["agent.approval.request", "learning.assignment.manage"], false, () => f.service.execute(requested.id)),
    /unavailable, expired, or already executed/
  );
  await assert.rejects(
    f.run("requester", ["agent.approval.request", "learning.assignment.manage"], false, () => f.service.execute(requested.id)),
    /requires a verified MFA session/
  );
  await assert.rejects(
    f.run("requester", ["agent.approval.request"], true, () => f.service.execute(requested.id)),
    /lacks a required permission/
  );
  assert.equal(f.approvals.rows[0].status, "APPROVED");
});

test("requesters can read only their own approval status and expired requests are finalized", async () => {
  const f = fixture();
  const first = await f.run("requester", ["agent.approval.request"], false, () =>
    f.service.request({
      conversationId: "22222222-2222-4222-8222-222222222222",
      toolId: "academic.course.update",
      summary: "Update course",
      arguments: { title: "Updated" }
    })
  );
  const other = { ...f.approvals.rows[0], _id: "33333333-3333-4333-8333-333333333333", requesterId: "other-requester" };
  f.approvals.rows.push(other);
  const own = await f.run("requester", ["agent.approval.request"], false, () => f.service.listRequested());
  assert.deepEqual(own.map(item => item.id), [first.id]);
  f.approvals.rows.find(row => row._id === first.id).expiresAt = new Date(Date.now() - 1000);
  const expired = await f.run("requester", ["agent.approval.request"], false, () => f.service.listRequested());
  assert.equal(expired[0].status, "EXPIRED");
  assert.equal(f.approvals.rows.find(row => row.requesterId === "other-requester").status, "PENDING");
  const expiryEvents = f.events.filter(event => event.eventType === "agent.approval.expired");
  assert.equal(expiryEvents.length, 1);
  assert.equal(expiryEvents[0].aggregateId, first.id);
  assert.equal(expiryEvents[0].payload.requesterId, "requester");
  assert.equal("actionPayload" in expiryEvents[0].payload, false);
  await f.run("requester", ["agent.approval.request"], false, () => f.service.listRequested());
  assert.equal(f.events.filter(event => event.eventType === "agent.approval.expired").length, 1);
  await assert.rejects(f.run("requester", [], false, () => f.service.listRequested()), /lacks a required permission/);
});

test("approval request stores a bounded digest-bound payload and publishes its outbox event", async () => {
  const f = fixture();
  const result = await f.run("requester", ["agent.approval.request"], false, () =>
    f.service.request({
      conversationId: "22222222-2222-4222-8222-222222222222",
      toolId: "academic.course.update",
      summary: "Update course details",
      arguments: { courseId: "course-1", title: "Updated title" }
    })
  );
  assert.equal(result.status, "PENDING");
  assert.equal(f.approvals.rows.length, 1);
  assert.equal(f.approvals.rows[0].payloadDigest.length, 64);
  assert.equal(f.events[0].eventType, "agent.approval.requested");
  assert.equal("actionPayload" in result, false);
});

test("approval request rejects sensitive argument fields and missing request permission", async () => {
  const f = fixture();
  await assert.rejects(f.run("requester", ["agent.approval.request"], false, () =>
    f.service.request({
      conversationId: "22222222-2222-4222-8222-222222222222",
      toolId: "academic.courses.list",
      summary: "Read courses",
      arguments: { limit: 10 }
    })
  ), /not registered as an approval-required/);
  await assert.rejects(f.run("requester", ["agent.approval.request"], false, () =>
    f.service.request({
      conversationId: "22222222-2222-4222-8222-222222222222",
      toolId: "academic.course.update",
      summary: "Update course",
      arguments: { apiToken: "must-not-persist" }
    })
  ), /forbidden or unsupported/);
  await assert.rejects(f.run("requester", [], false, () =>
    f.service.request({
      conversationId: "22222222-2222-4222-8222-222222222222",
      toolId: "academic.course.update",
      summary: "Update course",
      arguments: { title: "Updated" }
    })
  ), /lacks a required permission/);
  assert.equal(f.approvals.rows.length, 0);
});

test("only a different MFA-verified reviewer can decide a pending approval", async () => {
  const f = fixture();
  const requested = await f.run("requester", ["agent.approval.request", "agent.approval.review"], true, () =>
    f.service.request({
      conversationId: "22222222-2222-4222-8222-222222222222",
      toolId: "academic.course.update",
      summary: "Update course",
      arguments: { title: "Updated" }
    })
  );
  await assert.rejects(f.run("requester", ["agent.approval.review"], true, () =>
    f.service.decide(requested.id, "APPROVED")
  ), /cannot approve or reject their own action/);
  await assert.rejects(f.run("reviewer", ["agent.approval.review"], false, () =>
    f.service.decide(requested.id, "APPROVED")
  ), /MFA/);
  const result = await f.run("reviewer", ["agent.approval.review"], true, () =>
    f.service.decide(requested.id, "APPROVED", "Reviewed and authorized")
  );
  assert.equal(result.status, "APPROVED");
  assert.equal(result.decidedBy, "reviewer");
  assert.equal(f.events.at(-1).eventType, "agent.approval.approved");
});

test("approval decisions are single-use and expired requests leave the review queue", async () => {
  const f = fixture();
  const requested = await f.run("requester", ["agent.approval.request"], false, () =>
    f.service.request({
      conversationId: "22222222-2222-4222-8222-222222222222",
      toolId: "academic.course.update",
      summary: "Update course",
      arguments: { title: "Updated" }
    })
  );
  await f.run("reviewer", ["agent.approval.review"], true, () =>
    f.service.decide(requested.id, "REJECTED")
  );
  await assert.rejects(f.run("reviewer-2", ["agent.approval.review"], true, () =>
    f.service.decide(requested.id, "APPROVED")
  ), /no longer pending/);

  const expiring = await f.run("requester", ["agent.approval.request"], false, () =>
    f.service.request({
      conversationId: "22222222-2222-4222-8222-222222222222",
      toolId: "academic.course.update",
      summary: "Another update",
      arguments: { title: "Another" }
    })
  );
  f.approvals.rows.find(row => row._id === expiring.id).expiresAt = new Date(Date.now() - 1000);
  const pending = await f.run("reviewer", ["agent.approval.review"], true, () => f.service.listPending());
  assert.equal(pending.length, 0);
  assert.equal(f.approvals.rows.find(row => row._id === expiring.id).status, "EXPIRED");
  const expiryEvent = f.events.find(event => event.aggregateId === expiring.id && event.eventType === "agent.approval.expired");
  assert.ok(expiryEvent);
  assert.equal(expiryEvent.payload.toolId, "academic.course.update");
});


test("approval payload snapshots reject accessor-backed array elements without invoking getters", async () => {
  const f = fixture();
  const args = [];
  let getterInvoked = false;
  Object.defineProperty(args, "0", {
    enumerable: true,
    get() { getterInvoked = true; return "unsafe"; }
  });
  args.length = 1;
  await assert.rejects(f.run("requester", ["agent.approval.request"], false, () =>
    f.service.request({
      conversationId: "22222222-2222-4222-8222-222222222222",
      toolId: "academic.course.update",
      summary: "Update course",
      arguments: { values: args }
    })
  ), /data values only/);
  assert.equal(getterInvoked, false);
});

test("attempting to decide an expired request finalizes it and publishes its expiry event", async () => {
  const f = fixture();
  const requested = await f.run("requester", ["agent.approval.request"], false, () =>
    f.service.request({
      conversationId: "22222222-2222-4222-8222-222222222222",
      toolId: "academic.course.update",
      summary: "Update course",
      arguments: { title: "Updated" }
    })
  );
  f.approvals.rows.find(row => row._id === requested.id).expiresAt = new Date(Date.now() - 1000);
  await assert.rejects(
    f.run("reviewer", ["agent.approval.review"], true, () =>
      f.service.decide(requested.id, "APPROVED")
    ),
    /no longer pending or has expired/
  );
  assert.equal(f.approvals.rows.find(row => row._id === requested.id).status, "EXPIRED");
  const events = f.events.filter(event =>
    event.eventType === "agent.approval.expired" && event.aggregateId === requested.id
  );
  assert.equal(events.length, 1);
  assert.equal(events[0].payload.toolId, "academic.course.update");
});
