const test=require("node:test");
const assert=require("node:assert/strict");
const {evaluateDeploymentOperationTransition,evaluateDeploymentWorkerLease}=require("../dist/mac/deployment-operation-policy");
const now="2026-12-23T10:00:00Z";
const operation={operationId:"operation-0001",tenantId:"tenant-0001",state:"queued",version:4,idempotencyKey:"idem-key-0001",createdAt:"2026-12-23T09:00:00Z",updatedAt:"2026-12-23T09:30:00Z",lease:{workerId:"worker-0001",fencingToken:3,expiresAt:"2026-12-23T10:02:00Z"}};
const request={targetState:"executing",expectedVersion:4,idempotencyKey:"idem-key-0001",actorId:"worker-0001",occurredAt:now,reason:"Worker claimed deployment operation."};
const context={tenantId:"tenant-0001",asOf:now,workerId:"worker-0001",fencingToken:3};

test("allows a tenant-bound queued operation to enter execution under a valid lease",()=>{const r=evaluateDeploymentOperationTransition(operation,request,context);assert.equal(r.allowed,true);assert.equal(r.nextVersion,5);});
test("rejects stale versions, idempotency mismatch and cross-tenant transitions",()=>{assert.equal(evaluateDeploymentOperationTransition(operation,{...request,expectedVersion:3},context).code,"VERSION_CONFLICT");assert.equal(evaluateDeploymentOperationTransition(operation,{...request,idempotencyKey:"idem-key-9999"},context).code,"IDEMPOTENCY_KEY_MISMATCH");assert.equal(evaluateDeploymentOperationTransition(operation,request,{...context,tenantId:"tenant-0002"}).code,"INVALID_OPERATION_ENVELOPE");});
test("rejects expired or mismatched worker leases and stale fencing tokens",()=>{assert.equal(evaluateDeploymentOperationTransition({...operation,lease:{...operation.lease,expiresAt:"2026-12-23T09:59:00Z"}},request,context).code,"WORKER_LEASE_INVALID");assert.equal(evaluateDeploymentOperationTransition(operation,request,{...context,fencingToken:2}).code,"WORKER_LEASE_INVALID");});
test("enforces explicit lifecycle and immutable terminal states",()=>{assert.equal(evaluateDeploymentOperationTransition({...operation,state:"succeeded"}, {...request,targetState:"executing"},context).code,"TERMINAL_STATE_IMMUTABLE");assert.equal(evaluateDeploymentOperationTransition({...operation,state:"requested"}, {...request,targetState:"succeeded"},context).code,"TRANSITION_NOT_ALLOWED");});
test("allows only monotonic bounded worker lease claims",()=>{assert.equal(evaluateDeploymentWorkerLease(null,{workerId:"worker-0001",fencingToken:1,expiresAt:"2026-12-23T10:04:00Z"},{asOf:now,expectedFencingToken:0}).allowed,true);assert.equal(evaluateDeploymentWorkerLease(null,{workerId:"worker-0001",fencingToken:2,expiresAt:"2026-12-23T10:04:00Z"},{asOf:now,expectedFencingToken:0}).code,"FENCING_TOKEN_NOT_MONOTONIC");assert.equal(evaluateDeploymentWorkerLease(null,{workerId:"worker-0001",fencingToken:1,expiresAt:"2026-12-23T10:10:00Z"},{asOf:now,expectedFencingToken:0}).code,"LEASE_EXPIRY_OUT_OF_RANGE");});

test("prevents a new worker from taking over an unexpired lease and permits reclaim after expiry",()=>{
  const active={workerId:"worker-0001",fencingToken:3,expiresAt:"2026-12-23T10:02:00Z"};
  const next={workerId:"worker-0002",fencingToken:4,expiresAt:"2026-12-23T10:04:00Z"};
  assert.equal(evaluateDeploymentWorkerLease(active,next,{asOf:now,expectedFencingToken:3}).code,"LEASE_STILL_ACTIVE");
  const expired={...active,expiresAt:"2026-12-23T09:59:00Z"};
  assert.equal(evaluateDeploymentWorkerLease(expired,next,{asOf:now,expectedFencingToken:3}).allowed,true);
});

const {evaluateDeploymentWorkerLeaseRenewal}=require("../dist/mac/deployment-operation-policy");

test("allows the same worker and fencing token to renew an unexpired lease",()=>{
  const current={workerId:"worker-0001",fencingToken:3,expiresAt:"2026-12-23T10:02:00Z"};
  const next={workerId:"worker-0001",fencingToken:3,expiresAt:"2026-12-23T10:04:00Z"};
  assert.equal(evaluateDeploymentWorkerLeaseRenewal(current,next,{asOf:now}).allowed,true);
});

test("rejects cross-worker, stale-fence, expired and overlong lease renewals",()=>{
  const current={workerId:"worker-0001",fencingToken:3,expiresAt:"2026-12-23T10:02:00Z"};
  const next={workerId:"worker-0001",fencingToken:3,expiresAt:"2026-12-23T10:04:00Z"};
  assert.equal(evaluateDeploymentWorkerLeaseRenewal(current,{...next,workerId:"worker-0002"},{asOf:now}).code,"LEASE_OWNER_OR_FENCE_MISMATCH");
  assert.equal(evaluateDeploymentWorkerLeaseRenewal(current,{...next,fencingToken:2},{asOf:now}).code,"LEASE_OWNER_OR_FENCE_MISMATCH");
  assert.equal(evaluateDeploymentWorkerLeaseRenewal({...current,expiresAt:"2026-12-23T09:59:00Z"},next,{asOf:now}).code,"LEASE_EXPIRED");
  assert.equal(evaluateDeploymentWorkerLeaseRenewal(current,{...next,expiresAt:"2026-12-23T10:06:00Z"},{asOf:now}).code,"LEASE_RENEWAL_EXPIRY_OUT_OF_RANGE");
  assert.equal(evaluateDeploymentWorkerLeaseRenewal(current,{...next,expiresAt:current.expiresAt},{asOf:now}).code,"LEASE_RENEWAL_EXPIRY_OUT_OF_RANGE");
});
