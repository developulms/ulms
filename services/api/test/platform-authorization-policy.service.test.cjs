const test = require("node:test");
const assert = require("node:assert/strict");
const { PlatformAuthorizationPolicyService } = require("../dist/platform-admin/platform-authorization-policy.service");

const now = Date.now();
const policy = {
  tenantId: "tenant-a",
  id: "course-read",
  effect: "ALLOW",
  action: "course.read",
  resourceType: "course",
  status: "ACTIVE",
  validFrom: new Date(now - 60_000).toISOString(),
  validUntil: new Date(now + 60 * 60_000).toISOString()
};

function principal(subjectId, authTime = Math.floor(Date.now() / 1000)) {
  return {
    subjectId,
    tenantIds: [],
    authenticationContext: {
      acr: "urn:ulms:platform-admin:mfa",
      amr: ["pwd", "otp"],
      authTime
    }
  };
}

function setup({ grant = true, currentVersion = 0 } = {}) {
  const calls = { grants: [], audits: [], approval: null, applied: null, executed: 0 };
  const mongo = { withTransaction: async callback => callback({ inTransaction: () => true }) };
  const audit = {
    hasGrant: async (actorId, permission) => {
      calls.grants.push({ actorId, permission });
      return grant;
    },
    appendAudit: async event => {
      calls.audits.push(event);
      assert.ok(event.integrityHash);
      assert.ok(event.occurredAt instanceof Date);
    }
  };
  const approvals = {
    findPolicyVersion: async () => currentVersion,
    insertApproval: async approval => { calls.approval = approval; },
    findDecidableApproval: async (id, actorId) => {
      if (!calls.approval || calls.approval.approvalId !== id ||
          calls.approval.status !== "PENDING" || calls.approval.requestedBy === actorId ||
          calls.approval.expiresAt <= new Date()) return null;
      return calls.approval;
    },
    recordDecision: async (id, actorId, decision, at) => {
      if (!calls.approval || calls.approval.approvalId !== id ||
          calls.approval.status !== "PENDING" || calls.approval.requestedBy === actorId) return false;
      calls.approval.status = decision;
      calls.approval.decision = decision;
      calls.approval.decidedBy = actorId;
      calls.approval.decidedAt = at;
      return true;
    },
    findExecutableApproval: async id => calls.approval?.approvalId === id &&
      calls.approval.status === "APPROVED" && calls.approval.expiresAt > new Date()
      ? calls.approval : null,
    applyPolicy: async (value, expectedVersion, actorId) => {
      if (expectedVersion !== currentVersion) return null;
      calls.applied = { value, expectedVersion, actorId };
      return expectedVersion + 1;
    },
    markExecuted: async (id, approverId) => {
      if (!calls.approval || calls.approval.approvalId !== id ||
          calls.approval.status !== "APPROVED" || calls.approval.decidedBy !== approverId) return false;
      calls.approval.status = "EXECUTED";
      calls.executed += 1;
      return true;
    }
  };
  return { service: new PlatformAuthorizationPolicyService(mongo, audit, approvals), calls };
}

function withPolicyEnvironment(run) {
  const previousAcr = process.env.OIDC_PLATFORM_ADMIN_ACR;
  const previousAge = process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS;
  process.env.OIDC_PLATFORM_ADMIN_ACR = "urn:ulms:platform-admin:mfa";
  process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS = "300";
  return Promise.resolve().then(run).finally(() => {
    if (previousAcr === undefined) delete process.env.OIDC_PLATFORM_ADMIN_ACR;
    else process.env.OIDC_PLATFORM_ADMIN_ACR = previousAcr;
    if (previousAge === undefined) delete process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS;
    else process.env.PLATFORM_ADMIN_STEP_UP_MAX_AGE_SECONDS = previousAge;
  });
}

test("policy change requires independent approval and exact-payload application", () => withPolicyEnvironment(async () => {
  const { service, calls } = setup();
  const requested = await service.requestApproval({ principal: principal("requester"), policy, requestId: "mac-policy-1" });
  assert.equal(requested.status, "PENDING");
  assert.equal(calls.approval.requestedBy, "requester");
  assert.equal(calls.approval.payloadHash.length, 64);
  assert.equal(calls.approval.expectedVersion, 0);
  assert.equal(calls.audits.at(-1).action, "platform.authorization-policy.approval.request");

  const decision = await service.decide({
    principal: principal("independent-approver"),
    approvalId: requested.approvalId,
    decision: "APPROVED"
  });
  assert.equal(decision.status, "APPROVED");
  assert.equal(calls.approval.decidedBy, "independent-approver");

  const applied = await service.apply({
    principal: principal("requester"),
    approvalId: requested.approvalId,
    policy
  });
  assert.deepEqual(applied, { approvalId: requested.approvalId, status: "APPLIED", version: 1 });
  assert.equal(calls.applied.actorId, "requester");
  assert.equal(calls.applied.expectedVersion, 0);
  assert.equal(calls.executed, 1);
  assert.equal(calls.audits.at(-1).action, "platform.authorization-policy.apply");
}));

test("requester cannot approve their own security policy change", () => withPolicyEnvironment(async () => {
  const { service } = setup();
  const requested = await service.requestApproval({ principal: principal("same-admin"), policy });
  await assert.rejects(service.decide({
    principal: principal("same-admin"),
    approvalId: requested.approvalId,
    decision: "APPROVED"
  }), error => error.status === 409);
}));

test("approval cannot be applied with a payload different from the approved hash", () => withPolicyEnvironment(async () => {
  const { service, calls } = setup();
  const requested = await service.requestApproval({ principal: principal("requester"), policy });
  await service.decide({ principal: principal("approver"), approvalId: requested.approvalId, decision: "APPROVED" });
  const changed = { ...policy, effect: "DENY" };
  await assert.rejects(service.apply({
    principal: principal("requester"),
    approvalId: requested.approvalId,
    policy: changed
  }), error => error.status === 409);
  assert.equal(calls.applied, null);
  assert.equal(calls.executed, 0);
}));

test("missing policy-management grant is denied and audit evidence is retained", () => withPolicyEnvironment(async () => {
  const { service, calls } = setup({ grant: false });
  await assert.rejects(service.requestApproval({ principal: principal("requester"), policy }), error => error.status === 403);
  assert.equal(calls.approval, null);
  assert.equal(calls.audits.length, 1);
  assert.equal(calls.audits[0].outcome, "DENIED");
}));

test("invalid policy fields and unsupported keys are rejected", () => withPolicyEnvironment(async () => {
  const { service } = setup();
  await assert.rejects(service.requestApproval({
    principal: principal("requester"),
    policy: { ...policy, unreviewed: true }
  }), error => error.status === 400);
  await assert.rejects(service.requestApproval({
    principal: principal("requester"),
    policy: { ...policy, validUntil: new Date(now - 1000).toISOString() }
  }), error => error.status === 400);
}));

test("approved changes fail when the policy version changed after the request", () => withPolicyEnvironment(async () => {
  const { service, calls } = setup({ currentVersion: 0 });
  const requested = await service.requestApproval({ principal: principal("requester"), policy });
  await service.decide({ principal: principal("approver"), approvalId: requested.approvalId, decision: "APPROVED" });
  const staleSetup = setup({ currentVersion: 1 });
  staleSetup.calls.approval = calls.approval;
  await assert.rejects(staleSetup.service.apply({
    principal: principal("requester"),
    approvalId: requested.approvalId,
    policy
  }), error => error.status === 409);
  assert.equal(staleSetup.calls.applied, null);
  assert.equal(staleSetup.calls.executed, 0);
}));

test("rejects Proxy-backed policy records before invoking reflection traps",()=>withPolicyEnvironment(async()=>{
 let invoked=false;
 const hostile=new Proxy(policy,{getPrototypeOf(){invoked=true;throw new Error("prototype trap");},ownKeys(){invoked=true;throw new Error("keys trap");},getOwnPropertyDescriptor(){invoked=true;throw new Error("descriptor trap");}});
 const {service,calls}=setup();
 await assert.rejects(service.requestApproval({principal:principal("requester"),policy:hostile}),error=>error.status===400);
 assert.equal(invoked,false);assert.equal(calls.approval,null);assert.equal(calls.audits.length,0);
}));
test("rejects accessors, hidden fields and symbol-bearing policy records",()=>withPolicyEnvironment(async()=>{
 let invoked=false;
 const accessor={...policy};Object.defineProperty(accessor,"action",{enumerable:true,get(){invoked=true;return "course.write";}});
 const hidden={...policy};Object.defineProperty(hidden,"extra",{enumerable:false,value:true});
 const symbolic={...policy,[Symbol("extra")]:true};
 const {service}=setup();
 await assert.rejects(service.requestApproval({principal:principal("requester"),policy:accessor}),error=>error.status===400);
 await assert.rejects(service.requestApproval({principal:principal("requester"),policy:hidden}),error=>error.status===400);
 await assert.rejects(service.requestApproval({principal:principal("requester"),policy:symbolic}),error=>error.status===400);
 assert.equal(invoked,false);
}));
