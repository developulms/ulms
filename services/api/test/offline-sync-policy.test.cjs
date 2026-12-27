const test=require("node:test");
const assert=require("node:assert/strict");
const {BadRequestException}=require("@nestjs/common");
const {createOfflineMutationEnvelope,recordOfflineSyncOutcome}=require("../dist/offline/offline-sync-policy");
const tenant="tenant-a",device="device-a";
const policy=(overrides={})=>({tenantId:tenant,deviceId:device,policyId:"offline-policy-v1",enabled:true,maxPayloadBytes:1024*1024,allowedAggregateTypes:["public_course_content","user_preferences","draft_workspace"],expiresAt:"2027-01-01T00:00:00.000Z",...overrides});
const input=(overrides={})=>({operationId:"operation-001",aggregateType:"user_preferences",aggregateId:"preferences-001",operation:"update",baseVersion:3,schemaVersion:1,localSequence:1,payloadSizeBytes:128,payloadDigest:"a".repeat(64),idempotencyKey:"offline-op-0001",queuedAt:"2026-12-01T10:00:00.000Z",expiresAt:"2026-12-02T10:00:00.000Z",...overrides});
const envelope=(overrides={})=>createOfflineMutationEnvelope(input(overrides),tenant,device,policy());
const response=(overrides={})=>({operationId:"operation-001",outcome:"accepted",serverVersion:4,processedAt:"2026-12-01T10:01:00.000Z",receiptId:"sync-receipt-001",...overrides});

test("creates a frozen tenant/device-bound queued envelope",()=>{const value=envelope();assert.equal(value.tenantId,tenant);assert.equal(value.deviceId,device);assert.equal(value.state,"queued");assert.ok(Object.isFrozen(value));assert.equal("payload" in value,false);});
test("rejects client tenant/device fields and mismatched or disabled device policy",()=>{assert.throws(()=>createOfflineMutationEnvelope({...input(),tenantId:"tenant-b"},tenant,device,policy()),BadRequestException);assert.throws(()=>createOfflineMutationEnvelope(input(),tenant,"device-b",policy()),BadRequestException);assert.throws(()=>createOfflineMutationEnvelope(input(),tenant,device,policy({enabled:false})),BadRequestException);assert.throws(()=>createOfflineMutationEnvelope(input(),tenant,device,policy({tenantId:"tenant-b"})),BadRequestException);});
test("allows only public content and internal preferences/drafts",()=>{assert.equal(envelope({aggregateType:"public_course_content",operation:"create",baseVersion:0}).classification,"public");assert.equal(envelope({aggregateType:"draft_workspace"}).aggregateType,"draft_workspace");for(const type of ["grades","attendance","transcripts","finance","identity","personnel","private_messages"])assert.throws(()=>envelope({aggregateType:type}),BadRequestException);assert.throws(()=>envelope({aggregateType:"public_course_content",classification:"internal"}),BadRequestException);});
test("enforces payload bounds, digest, idempotency, schema and version rules",()=>{for(const change of [{payloadSizeBytes:0},{payloadSizeBytes:1024*1024+1},{payloadSizeBytes:1.5},{payloadDigest:"BAD"},{idempotencyKey:"short"},{schemaVersion:0},{localSequence:0},{operation:"create",baseVersion:2},{operation:"update",baseVersion:0},{baseVersion:-1}])assert.throws(()=>envelope(change),BadRequestException);});
test("rejects malformed dates, expiry and unknown/accessor fields",()=>{for(const change of [{queuedAt:"tomorrow"},{expiresAt:"2026-11-30T00:00:00.000Z"},{expiresAt:"2027-01-02T00:00:00.000Z"}])assert.throws(()=>createOfflineMutationEnvelope(input(change),tenant,device,policy()),BadRequestException);assert.throws(()=>createOfflineMutationEnvelope({...input(),extra:true},tenant,device,policy()),BadRequestException);assert.throws(()=>createOfflineMutationEnvelope({...input(),classification:"restricted"},tenant,device,policy()),BadRequestException);const accessor=input();Object.defineProperty(accessor,"aggregateId",{get:()=>"preferences-001",enumerable:true});assert.throws(()=>createOfflineMutationEnvelope(accessor,tenant,device,policy()),BadRequestException);});
test("records an accepted sync receipt and server version",()=>{const value=recordOfflineSyncOutcome(envelope(),tenant,device,response());assert.equal(value.state,"acknowledged");assert.equal(value.serverVersion,4);assert.equal(value.syncReceiptId,"sync-receipt-001");assert.ok(Object.isFrozen(value));});
test("surfaces version conflicts without automatic last-write-wins resolution",()=>{const value=recordOfflineSyncOutcome(envelope(),tenant,device,response({outcome:"conflict",serverVersion:5,reason:"Server record changed since local base version"}));assert.equal(value.state,"conflict");assert.equal(value.serverVersion,5);assert.equal(value.conflictReason,"Server record changed since local base version");});
test("records rejection with a reason and rejects malformed server responses",()=>{const value=recordOfflineSyncOutcome(envelope(),tenant,device,response({outcome:"rejected",serverVersion:4,reason:"Policy no longer permits this mutation"}));assert.equal(value.state,"rejected");for(const change of [{operationId:"other"},{outcome:"merged"},{serverVersion:3},{processedAt:"tomorrow"},{receiptId:""},{outcome:"conflict",reason:" " }])assert.throws(()=>recordOfflineSyncOutcome(envelope(),tenant,device,response(change)),BadRequestException);});
test("prevents cross-tenant/device outcomes and replaying terminal responses",()=>{const value=envelope();assert.throws(()=>recordOfflineSyncOutcome(value,"tenant-b",device,response()),BadRequestException);assert.throws(()=>recordOfflineSyncOutcome(value,tenant,"device-b",response()),BadRequestException);const accepted=recordOfflineSyncOutcome(value,tenant,device,response());assert.throws(()=>recordOfflineSyncOutcome(accepted,tenant,device,response({operationId:"operation-002"})),BadRequestException);});


test("rejects proxy-backed offline records and aggregate arrays before invoking traps",()=>{
 let invoked=false;
 const proxyInput=new Proxy(input(),{get(){invoked=true;throw new Error("offline input trap must not execute");}});
 assert.throws(()=>createOfflineMutationEnvelope(proxyInput,tenant,device,policy()),BadRequestException);
 assert.equal(invoked,false);
 const proxyPolicy=new Proxy(policy(),{ownKeys(){invoked=true;throw new Error("device policy trap must not execute");}});
 assert.throws(()=>createOfflineMutationEnvelope(input(),tenant,device,proxyPolicy),BadRequestException);
 assert.equal(invoked,false);
 const proxyTypes=new Proxy(["user_preferences"],{get(){invoked=true;throw new Error("aggregate array trap must not execute");}});
 assert.throws(()=>createOfflineMutationEnvelope(input(),tenant,device,policy({allowedAggregateTypes:proxyTypes})),BadRequestException);
 assert.equal(invoked,false);
 const queued=envelope();
 const proxyEnvelope=new Proxy(queued,{get(){invoked=true;throw new Error("persisted envelope trap must not execute");}});
 assert.throws(()=>recordOfflineSyncOutcome(proxyEnvelope,tenant,device,response()),BadRequestException);
 assert.equal(invoked,false);
 const proxyResponse=new Proxy(response(),{ownKeys(){invoked=true;throw new Error("sync response trap must not execute");}});
 assert.throws(()=>recordOfflineSyncOutcome(queued,tenant,device,proxyResponse),BadRequestException);
 assert.equal(invoked,false);
});


test("rejects revoked Proxy arrays at device policy and record boundaries without leaking native TypeErrors",()=>{
 const revokedTypes=Proxy.revocable(["user_preferences"],{});revokedTypes.revoke();
 assert.throws(()=>createOfflineMutationEnvelope(input(),tenant,device,policy({allowedAggregateTypes:revokedTypes.proxy})),BadRequestException);
 const revokedPolicy=Proxy.revocable(policy(),{});revokedPolicy.revoke();
 assert.throws(()=>createOfflineMutationEnvelope(input(),tenant,device,revokedPolicy.proxy),BadRequestException);
 const queued=envelope();
 const revokedEnvelope=Proxy.revocable(queued,{});revokedEnvelope.revoke();
 assert.throws(()=>recordOfflineSyncOutcome(revokedEnvelope.proxy,tenant,device,response()),BadRequestException);
 const revokedResponse=Proxy.revocable(response(),{});revokedResponse.revoke();
 assert.throws(()=>recordOfflineSyncOutcome(queued,tenant,device,revokedResponse.proxy),BadRequestException);
 const revokedArray=Proxy.revocable(["user_preferences"],{});revokedArray.revoke();
 assert.throws(()=>createOfflineMutationEnvelope(input(),tenant,device,policy({allowedAggregateTypes:revokedArray.proxy})),BadRequestException);
});
