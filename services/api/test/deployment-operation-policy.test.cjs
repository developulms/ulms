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

test("fails closed on proxy reflection traps before evaluating deployment policy",()=>{
  const hostile = [
    new Proxy(operation,{getPrototypeOf(){throw new Error("prototype trap");}}),
    new Proxy(operation,{ownKeys(){throw new Error("keys trap");}}),
    new Proxy(operation,{getOwnPropertyDescriptor(){throw new Error("descriptor trap");}})
  ];
  for (const value of hostile) {
    assert.throws(()=>evaluateDeploymentOperationTransition(value,request,context),TypeError);
  }
  assert.throws(()=>evaluateDeploymentOperationTransition(operation,
    new Proxy(request,{ownKeys(){throw new Error("request keys trap");}}),context),TypeError);
  assert.throws(()=>evaluateDeploymentOperationTransition(operation,request,
    new Proxy(context,{getPrototypeOf(){throw new Error("context prototype trap");}})),TypeError);
});

test("rejects proxy-backed nested worker leases without invoking their traps",()=>{
  const hostileOperation={...operation,lease:new Proxy(operation.lease,{ownKeys(){throw new Error("lease keys trap");}})};
  assert.equal(evaluateDeploymentOperationTransition(hostileOperation,request,context).code,"WORKER_LEASE_INVALID");
  const hostileCurrent=new Proxy(operation.lease,{getPrototypeOf(){throw new Error("current lease prototype trap");}});
  assert.equal(evaluateDeploymentWorkerLease(hostileCurrent,
    {workerId:"worker-0002",fencingToken:4,expiresAt:"2026-12-23T10:04:00Z"},
    {asOf:now,expectedFencingToken:3}).code,"INVALID_LEASE_ENVELOPE");
});

test("rejects hidden and accessor properties without executing getters",()=>{
  let getterCalls=0;
  const hidden={...operation};
  Object.defineProperty(hidden,"extra",{value:true,enumerable:false});
  assert.throws(()=>evaluateDeploymentOperationTransition(hidden,request,context),TypeError);
  const accessor={...request};
  Object.defineProperty(accessor,"actorId",{enumerable:true,get(){getterCalls+=1;return request.actorId;}});
  assert.throws(()=>evaluateDeploymentOperationTransition(operation,accessor,context),TypeError);
  assert.equal(getterCalls,0);
});
