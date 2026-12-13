const test = require("node:test");
const assert = require("node:assert/strict");
const { PlatformDemoDataApprovalService } = require("../dist/platform-admin/platform-demo-data-approval.service");

const ACR = "urn:ulms:platform-admin:mfa";
function principal(subjectId) {
  return {
    subjectId,
    authenticationContext: {
      acr: ACR,
      amr: ["pwd", "otp"],
      authTime: Math.floor(Date.now() / 1000)
    }
  };
}
const datasetId = "2c8a9d8b-3b4e-4e8d-9f22-6b6c4a9f0137";
const dataset = {
  datasetId,
  name: "Synthetic acceptance fixtures",
  description: "Isolated synthetic TEST fixtures",
  environment: "TEST",
  records: [{
    fixtureId: "demo-student-001",
    entityType: "student",
    demoOnly: true,
    displayName: "Example Learner",
    attributes: { studentNumber: "DEMO-001", email: "learner@example.invalid" }
  }]
};

function setup({ grants = ["platform.demo_data.manage", "platform.action.approve"], existingDataset = null, approvalFound = true, updateCount = 1, approvedApproval = null, transitionResult = true, removeResult = true, markExecutedResult = true } = {}) {
  const calls = { grants: [], audits: [], inserted: [], updates: [], datasetReads: 0, datasetsInserted: [], transitions: [], removals: [], executed: [] };
  const repository = {
    listPending: async () => [],
    findDatasetState: async () => { calls.datasetReads += 1; return existingDataset; },
    insertApproval: async document => { calls.inserted.push(document); },
    findOwnApproval: async () => approvalFound ? { approvalId: "approval-1", action: "create", datasetId, status: "PENDING", requestedAt: new Date(), expiresAt: new Date(Date.now() + 60_000) } : null,
    expireOwnApproval: async () => {},
    findDecidableApproval: async () => approvalFound ? { _id: "approval-object-id" } : null,
    findApprovedOwnApproval: async (_approvalId, requesterId) => approvedApproval && approvedApproval.requestedBy === requesterId ? approvedApproval : null,
    insertDataset: async document => { calls.datasetsInserted.push(document); },
    transitionDataset: async (...args) => { calls.transitions.push(args); return transitionResult; },
    removeDataset: async (...args) => { calls.removals.push(args); return removeResult; },
    markExecuted: async (...args) => { calls.executed.push(args); return markExecutedResult; },
    recordDecision: async (approvalId, actorId, decision, now) => {
      calls.updates.push({ filter: { approvalId, requestedBy: { $ne: actorId } }, update: { $set: { status: decision, decision, decidedBy: actorId, decidedAt: now } } });
      return updateCount === 1;
    }
  };
  const mongo = { withTransaction: async callback => callback({}) };
  const audit = {
    hasGrant: async (_actorId, permission) => { calls.grants.push(permission); return grants.includes(permission); },
    appendAudit: async (event) => { calls.audits.push(event); }
  };
  return { service: new PlatformDemoDataApprovalService(mongo, audit, repository), calls };
}

test("creates a bounded TEST-only approval request and stores it pending", async () => {
  const oldAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  const oldAge = process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS;
  process.env.OIDC_PLATFORM_ADMIN_ACR = ACR;
  process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS = "300";
  try {
    const { service, calls } = setup();
    const result = await service.request({ principal: principal("requester-1"), action: "create", datasetId, dataset });
    assert.match(result.approvalId, /^[0-9a-f-]{36}$/i);
    assert.equal(result.status, "PENDING");
    assert.equal(calls.inserted.length, 1);
    assert.equal(calls.inserted[0].status, "PENDING");
    assert.equal(calls.inserted[0].requestedBy, "requester-1");
    assert.equal(calls.inserted[0].dataset.records[0].demoOnly, true);
    assert.equal(calls.audits[0].outcome, "SUCCESS");
    assert.match(calls.audits[0].integrityHash, /^[a-f0-9]{64}$/);
  } finally {
    if (oldAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR; else process.env.OIDC_PLATFORM_ADMIN_ACR = oldAcr;
    if (oldAge === undefined) delete process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS; else process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS = oldAge;
  }
});

test("requires a different authorized administrator to decide the request", async () => {
  const oldAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  process.env.OIDC_PLATFORM_ADMIN_ACR = ACR;
  try {
    const { service, calls } = setup();
    const result = await service.decide({
      principal: principal("independent-approver"),
      approvalId: "2c8a9d8b-3b4e-4e8d-9f22-6b6c4a9f0137",
      decision: "APPROVED"
    });
    assert.equal(result.status, "APPROVED");
    assert.equal(calls.grants[0], "platform.action.approve");
    assert.equal(calls.updates.length, 1);
    assert.equal(calls.updates[0].update.$set.decidedBy, "independent-approver");
    assert.equal(calls.audits[0].outcome, "SUCCESS");
  } finally {
    if (oldAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR; else process.env.OIDC_PLATFORM_ADMIN_ACR = oldAcr;
  }
});

test("prevents requester self-approval", async () => {
  const oldAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  process.env.OIDC_PLATFORM_ADMIN_ACR = ACR;
  try {
    const { service, calls } = setup({ approvalFound: false });
    await assert.rejects(service.decide({
      principal: principal("same-requester"),
      approvalId: "2c8a9d8b-3b4e-4e8d-9f22-6b6c4a9f0137",
      decision: "APPROVED"
    }), error => error.status === 409);
    assert.equal(calls.updates.length, 0);
    assert.equal(calls.audits[0].outcome, "DENIED");
  } finally {
    if (oldAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR; else process.env.OIDC_PLATFORM_ADMIN_ACR = oldAcr;
  }
});

test("rejects sensitive fixture attributes and invalid production environments", async () => {
  const oldAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  process.env.OIDC_PLATFORM_ADMIN_ACR = ACR;
  try {
    const { service } = setup();
    await assert.rejects(service.request({
      principal: principal("requester-2"), action: "create", datasetId,
      dataset: { ...dataset, records: [{ ...dataset.records[0], attributes: { nationalId: "123" } }] }
    }), error => error.status === 400);
    await assert.rejects(service.request({
      principal: principal("requester-2"), action: "create", datasetId,
      dataset: { ...dataset, environment: "PRODUCTION" }
    }), error => error.status === 400);
    await assert.rejects(service.request({
      principal: principal("requester-2"), action: "create", datasetId,
      dataset: { ...dataset, records: [{ ...dataset.records[0], attributes: { email: "real.person@example.com" } }] }
    }), error => error.status === 400);
    await assert.rejects(service.request({
      principal: principal("requester-2"), action: "create", datasetId,
      dataset: { ...dataset, records: [{ ...dataset.records[0], displayName: "Jordan Smith" }] }
    }), error => error.status === 400);
    await assert.rejects(service.request({
      principal: principal("requester-2"), action: "create", datasetId,
      dataset: { ...dataset, records: [{ ...dataset.records[0], attributes: { studentNumber: "+1 (555) 123-4567" } }] }
    }), error => error.status === 400);
  } finally {
    if (oldAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR; else process.env.OIDC_PLATFORM_ADMIN_ACR = oldAcr;
  }
});

test("fails closed when the active management grant is missing", async () => {
  const oldAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  process.env.OIDC_PLATFORM_ADMIN_ACR = ACR;
  try {
    const { service, calls } = setup({ grants: [] });
    await assert.rejects(service.request({ principal: principal("unprivileged"), action: "create", datasetId, dataset }), error => error.status === 403);
    assert.equal(calls.inserted.length, 0);
    assert.equal(calls.audits[0].outcome, "DENIED");
  } finally {
    if (oldAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR; else process.env.OIDC_PLATFORM_ADMIN_ACR = oldAcr;
  }
});

test("executes a valid independent create approval as a disabled and hidden synthetic dataset", async () => {
  const oldAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  const oldAge = process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS;
  process.env.OIDC_PLATFORM_ADMIN_ACR = ACR;
  process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS = "300";
  try {
    const approvalId = "2c8a9d8b-3b4e-4e8d-9f22-6b6c4a9f0138";
    const approvedApproval = { approvalId, action: "create", datasetId, dataset, requestedBy: "requester-1", decidedBy: "approver-1", decision: "APPROVED" };
    const { service, calls } = setup({ approvedApproval });
    const result = await service.execute({ principal: principal("requester-1"), approvalId });
    assert.deepEqual(result, { approvalId, action: "create", datasetId, status: "EXECUTED" });
    assert.equal(calls.datasetsInserted.length, 1);
    assert.equal(calls.datasetsInserted[0].enabled, false);
    assert.equal(calls.datasetsInserted[0].hidden, true);
    assert.equal(calls.datasetsInserted[0].createdBy, "requester-1");
    assert.equal(calls.executed.length, 1);
    assert.equal(calls.audits[0].operation, "platform.demo_data.approval.execute");
    assert.equal(calls.audits[0].outcome, "SUCCESS");
  } finally {
    if (oldAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR; else process.env.OIDC_PLATFORM_ADMIN_ACR = oldAcr;
    if (oldAge === undefined) delete process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS; else process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS = oldAge;
  }
});

test("only the original requester can execute an independently approved operation", async () => {
  const oldAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  process.env.OIDC_PLATFORM_ADMIN_ACR = ACR;
  try {
    const approvalId = "2c8a9d8b-3b4e-4e8d-9f22-6b6c4a9f0138";
    const approvedApproval = { approvalId, action: "create", datasetId, dataset, requestedBy: "requester-1", decidedBy: "approver-1", decision: "APPROVED" };
    const { service, calls } = setup({ approvedApproval });
    await assert.rejects(service.execute({ principal: principal("approver-1"), approvalId }), error => error.status === 409);
    assert.equal(calls.datasetsInserted.length, 0);
    assert.equal(calls.audits[0].outcome, "DENIED");
  } finally {
    if (oldAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR; else process.env.OIDC_PLATFORM_ADMIN_ACR = oldAcr;
  }
});

test("removal requests require datasets to be disabled and hidden", async () => {
  const oldAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  process.env.OIDC_PLATFORM_ADMIN_ACR = ACR;
  try {
    const { service } = setup({ existingDataset: { enabled: true, hidden: true } });
    await assert.rejects(service.request({ principal: principal("requester-1"), action: "remove", datasetId }), error => error.status === 409);
  } finally {
    if (oldAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR; else process.env.OIDC_PLATFORM_ADMIN_ACR = oldAcr;
  }
});
