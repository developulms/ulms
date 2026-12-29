const test=require("node:test");
const assert=require("node:assert/strict");
const {BadRequestException,ConflictException}=require("@nestjs/common");
const {authorizeSecurityPolicyChange,assertSecurityPolicyCommandApplies}=require("../dist/mac/security-policy-administration-policy");
const tenant="tenant-a",digestA="a".repeat(64),digestB="b".repeat(64);
const context=(actorId,permission,grantId,mfaVerifiedAt="2026-12-22T09:59:00.000Z")=>({actorId,scope:"platform",permission,grantId,sessionId:"session-"+actorId,mfaAssurance:"phishing-resistant",mfaVerifiedAt});
const input=(overrides={})=>({commandId:"command-001",policyId:"policy-rbac-001",policyType:"rbac",targetScope:"tenant",targetTenantId:tenant,action:"create",expectedVersion:0,revision:1,previousDigest:null,payloadDigest:digestA,impact:"restrictive",reason:"Restrict access to protected academic record actions",idempotencyKey:"security-key-0001",requestedAt:"2026-12-22T10:00:00.000Z",expiresAt:"2026-12-22T10:10:00.000Z",...overrides});
const approval=(overrides={})=>({approvalId:"approval-001",decision:"approve",policyId:"policy-rbac-001",policyType:"rbac",targetScope:"tenant",targetTenantId:tenant,action:"create",expectedVersion:0,revision:1,payloadDigest:digestA,impact:"restrictive",approvedAt:"2026-12-22T10:02:00.000Z",approvalReason:"Reviewed least privilege and tenant boundary effects",approverContext:context("security-approver","security.policy.approve","grant-approver","2026-12-22T10:01:00.000Z"),...overrides});
const authorize=(overrides={},approvals=[approval()])=>authorizeSecurityPolicyChange(input(overrides),context("security-requester","security.policy.manage","grant-requester"),approvals);

test("authorizes immutable tenant-scoped security policy change with independent fresh-MFA approval",()=>{const command=authorize();assert.equal(command.status,"authorized");assert.equal(command.targetTenantId,tenant);assert.equal(command.approvals.length,1);assert.ok(Object.isFrozen(command)&&Object.isFrozen(command.approvals));});
test("rejects untrusted actor scope, permission, weak MFA and stale MFA",()=>{assert.throws(()=>authorizeSecurityPolicyChange(input(),{...context("x","security.policy.manage","g"),scope:"tenant"},[approval()]),BadRequestException);assert.throws(()=>authorizeSecurityPolicyChange(input(),context("x","other","g"),[approval()]),BadRequestException);assert.throws(()=>authorizeSecurityPolicyChange(input(),{...context("x","security.policy.manage","g"),mfaAssurance:"otp"},[approval()]),BadRequestException);assert.throws(()=>authorizeSecurityPolicyChange(input(),context("x","security.policy.manage","g","2026-12-22T09:00:00.000Z"),[approval()]),BadRequestException);});
test("requires exact policy binding, digest, version, expiry and valid command shape",()=>{assert.throws(()=>authorize({},[approval({payloadDigest:digestB})]),BadRequestException);assert.throws(()=>authorize({expectedVersion:1,revision:1}),BadRequestException);assert.throws(()=>authorize({expiresAt:"2026-12-22T10:20:00.000Z"}),BadRequestException);assert.throws(()=>authorize({policyType:"password"}),BadRequestException);assert.throws(()=>authorize({policyDocument:{allowAll:true}}),BadRequestException);});
test("rejects requester self-approval, duplicate approvers and invalid approval reason",()=>{assert.throws(()=>authorize({},[approval({approverContext:context("security-requester","security.policy.approve","grant-other")})]),BadRequestException);assert.throws(()=>authorize({impact:"weakening"},[approval({impact:"weakening"}),approval({approvalId:"approval-002",impact:"weakening"})]),BadRequestException);assert.throws(()=>authorize({},[approval({approvalReason:"short"})]),BadRequestException);});
test("requires two independent approvals for weakening security policy",()=>{const approvals=[approval({impact:"weakening"}),approval({approvalId:"approval-002",impact:"weakening",approvedAt:"2026-12-22T10:03:00.000Z",approvalReason:"Second independent risk review",approverContext:context("second-approver","security.policy.approve","grant-second","2026-12-22T10:02:00.000Z")})];const command=authorize({impact:"weakening"},approvals);assert.equal(command.approvals.length,2);});
test("rejects mismatched tenant target and self-supplied platform tenant",()=>{assert.throws(()=>authorize({targetTenantId:"tenant-b"}),BadRequestException);assert.throws(()=>authorize({targetScope:"platform",targetTenantId:tenant}),BadRequestException);});
test("rechecks create/update/retire version and digest at execution boundary",()=>{const created=authorize();assert.equal(assertSecurityPolicyCommandApplies(created,tenant,null,"2026-12-22T10:03:00.000Z"),true);const update=authorize({action:"update",expectedVersion:1,revision:2,previousDigest:digestA,payloadDigest:digestB},[approval({action:"update",expectedVersion:1,revision:2,payloadDigest:digestB})]);assert.equal(assertSecurityPolicyCommandApplies(update,tenant,{policyId:"policy-rbac-001",tenantId:tenant,version:1,digest:digestA,status:"active"},"2026-12-22T10:03:00.000Z"),true);assert.throws(()=>assertSecurityPolicyCommandApplies(update,tenant,{policyId:"policy-rbac-001",tenantId:tenant,version:2,digest:digestA,status:"active"},"2026-12-22T10:03:00.000Z"),ConflictException);assert.throws(()=>assertSecurityPolicyCommandApplies(created,"tenant-b",null,"2026-12-22T10:03:00.000Z"),BadRequestException);});
test("rejects expired command and missing current policy for update",()=>{const command=authorize({action:"update",expectedVersion:1,revision:2,previousDigest:digestA,payloadDigest:digestB},[approval({action:"update",expectedVersion:1,revision:2,payloadDigest:digestB})]);assert.throws(()=>assertSecurityPolicyCommandApplies(command,tenant,{policyId:"policy-rbac-001",tenantId:tenant,version:1,digest:digestA,status:"active"},"2026-12-22T10:20:00.000Z"),ConflictException);assert.throws(()=>assertSecurityPolicyCommandApplies(command,tenant,null,"2026-12-22T10:03:00.000Z"),BadRequestException);});


test("rejects accessor-backed policy commands without invoking getters", () => {
  let getterCalls = 0;
  const command = input();
  Object.defineProperty(command, "policyId", {
    enumerable: true,
    get() { getterCalls++; return "policy-rbac-001"; }
  });
  assert.throws(() => authorizeSecurityPolicyChange(
    command,
    context("security-requester", "security.policy.manage", "grant-requester"),
    [approval()]
  ), BadRequestException);
  assert.equal(getterCalls, 0);
});

test("rejects revoked proxies and hostile proxy traps at every record boundary", () => {
  const revokedCommand = Proxy.revocable(input(), {});
  revokedCommand.revoke();
  assert.throws(() => authorizeSecurityPolicyChange(
    revokedCommand.proxy,
    context("security-requester", "security.policy.manage", "grant-requester"),
    [approval()]
  ), BadRequestException);

  const hostileContext = new Proxy(context("security-requester", "security.policy.manage", "grant-requester"), {
    ownKeys() { throw new Error("untrusted proxy trap"); }
  });
  assert.throws(() => authorizeSecurityPolicyChange(input(), hostileContext, [approval()]), BadRequestException);

  const revokedCurrent = Proxy.revocable({
    policyId: "policy-rbac-001", tenantId: tenant, version: 1, digest: digestA, status: "active"
  }, {});
  revokedCurrent.revoke();
  const update = authorize(
    { action: "update", expectedVersion: 1, revision: 2, previousDigest: digestA, payloadDigest: digestB },
    [approval({ action: "update", expectedVersion: 1, revision: 2, payloadDigest: digestB })]
  );
  assert.throws(() => assertSecurityPolicyCommandApplies(
    update, tenant, revokedCurrent.proxy, "2026-12-22T10:03:00.000Z"
  ), BadRequestException);
});

test("rejects sparse, accessor-backed, decorated and proxied approval arrays without invoking getters", () => {
  const sparse = [approval()];
  delete sparse[0];
  assert.throws(() => authorize({}, sparse), BadRequestException);

  let getterCalls = 0;
  const accessor = [approval()];
  Object.defineProperty(accessor, "0", {
    enumerable: true,
    configurable: true,
    get() { getterCalls++; return approval(); }
  });
  assert.throws(() => authorize({}, accessor), BadRequestException);
  assert.equal(getterCalls, 0);

  const decorated = [approval()];
  decorated.extra = true;
  assert.throws(() => authorize({}, decorated), BadRequestException);

  const revoked = Proxy.revocable([approval()], {});
  revoked.revoke();
  assert.throws(() => authorize({}, revoked.proxy), BadRequestException);
});

test("rejects non-enumerable policy fields rather than accepting hidden command state", () => {
  const hidden = input();
  Object.defineProperty(hidden, "policyId", { value: "policy-rbac-001", enumerable: false });
  assert.throws(() => authorizeSecurityPolicyChange(
    hidden,
    context("security-requester", "security.policy.manage", "grant-requester"),
    [approval()]
  ), BadRequestException);
});
