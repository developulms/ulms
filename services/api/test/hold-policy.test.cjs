const test=require("node:test");
const assert=require("node:assert/strict");
const {BadRequestException,ConflictException}=require("@nestjs/common");
const {createLibraryHold,assignLibraryHold,fulfilLibraryHold,cancelLibraryHold,expireLibraryHold}=require("../dist/library/hold-policy");
const tenant="tenant-a",member="member-001",item="book-001";
const eligibility=(overrides={})=>({tenantId:tenant,memberId:member,eligible:true,...overrides});
const policy=(overrides={})=>({tenantId:tenant,policyId:"hold-policy-v1",maxActiveHoldsPerMember:3,holdExpiryDays:14,pickupWindowDays:3,itemId:item,holdable:true,...overrides});
const input=(overrides={})=>({holdId:"hold-001",memberId:member,itemId:item,placedAt:"2026-12-01T10:00:00.000Z",idempotencyKey:"hold-key-0001",reason:"Requested by member",...overrides});
const hold=(overrides={})=>{const value=input(overrides);return createLibraryHold(value,tenant,value.memberId,eligibility({memberId:value.memberId}),policy({itemId:value.itemId}),[]);};
const assignment=(current=hold(),queue=[current],overrides={})=>assignLibraryHold(current,tenant,"librarian-001",{expectedVersion:1,assignedAt:"2026-12-02T10:00:00.000Z",reason:"Copy returned",...overrides},queue,{tenantId:tenant,itemId:item,itemCopyId:"copy-001",available:true},policy());
const checkout=(overrides={})=>({tenantId:tenant,loanId:"loan-001",memberId:member,itemId:item,itemCopyId:"copy-001",checkedOutAt:"2026-12-02T10:05:00.000Z",...overrides});
const fulfil=(current=assignment())=>fulfilLibraryHold(current,tenant,"librarian-002",{expectedVersion:2,fulfilledAt:"2026-12-02T10:06:00.000Z",reason:"Loan created"},checkout());

test("creates a trusted tenant/member-bound FIFO hold with immutable history",()=>{const value=hold();assert.equal(value.status,"queued");assert.equal(value.queuePosition,1);assert.equal(value.tenantId,tenant);assert.ok(Object.isFrozen(value)&&Object.isFrozen(value.events));});
test("rejects cross-tenant, ineligible and non-holdable items",()=>{assert.throws(()=>createLibraryHold(input(),"tenant-b",member,eligibility(),policy(),[]),BadRequestException);assert.throws(()=>createLibraryHold(input(),tenant,member,eligibility({eligible:false}),policy(),[]),BadRequestException);assert.throws(()=>createLibraryHold(input(),tenant,member,eligibility(),policy({holdable:false}),[]),BadRequestException);assert.throws(()=>createLibraryHold(input(),tenant,member,eligibility(),policy({tenantId:"tenant-b"}),[]),BadRequestException);});
test("rejects duplicate active holds, duplicate idempotency and active-hold limit",()=>{const prior={tenantId:tenant,holdId:"old-1",memberId:member,itemId:item,idempotencyKey:"old-key-0001",placedAt:"2026-11-30T10:00:00.000Z",expiresAt:"2026-12-14T10:00:00.000Z",status:"queued"};assert.throws(()=>createLibraryHold(input(),tenant,member,eligibility(),policy(),[prior]),ConflictException);assert.throws(()=>createLibraryHold(input({idempotencyKey:"old-key-0001"}),tenant,member,eligibility(),policy(),[{...prior,itemId:"another-item"}]),BadRequestException);assert.throws(()=>createLibraryHold(input(),tenant,member,eligibility(),policy({maxActiveHoldsPerMember:1}),[{...prior,memberId:member,itemId:"another-item"}]),ConflictException);});
test("validates request shape, idempotency, timestamps and tenant-scoped existing queue",()=>{for(const change of [{holdId:" "},{idempotencyKey:"short"},{placedAt:"tomorrow"},{reason:" "},{actorId:"spoof"}])assert.throws(()=>hold(change),BadRequestException);assert.throws(()=>createLibraryHold(input(),tenant,member,eligibility(),policy(),[{tenantId:"tenant-b",holdId:"h",memberId:"m",itemId:item, idempotencyKey:"hold-key-9999",placedAt:"2026-11-30T10:00:00.000Z",expiresAt:"2026-12-14T10:00:00.000Z",status:"queued"}]),BadRequestException);});
test("assigns an available copy only to the oldest queued hold",()=>{const first=hold(),older=hold({holdId:"hold-000",memberId:"member-002",placedAt:"2026-11-30T10:00:00.000Z",idempotencyKey:"hold-key-0000"});const queue=[first,older];assert.throws(()=>assignment(first,queue),ConflictException);assert.throws(()=>assignment(first,[first,{...older,tenantId:"tenant-b"}]),BadRequestException);const ready=assignment(older,queue);assert.equal(ready.status,"ready");assert.equal(ready.assignedCopyId,"copy-001");assert.equal(ready.version,2);});
test("rejects unavailable copies, stale versions, mismatched policies and expired queued holds",()=>{const current=hold();assert.throws(()=>assignLibraryHold(current,tenant,"librarian-001",{expectedVersion:1,assignedAt:"2026-12-02T10:00:00.000Z",reason:"Ready"},[current],{tenantId:tenant,itemId:item,itemCopyId:"copy-001",available:false},policy()),ConflictException);assert.throws(()=>assignment(current,[current],{expectedVersion:2}),ConflictException);assert.throws(()=>assignLibraryHold(current,tenant,"librarian-001",{expectedVersion:1,assignedAt:"2026-12-20T10:00:00.000Z",reason:"Late"},[current],{tenantId:tenant,itemId:item,itemCopyId:"copy-001",available:true},policy()),ConflictException);});
test("fulfils a ready hold only against its exact checkout loan",()=>{const value=fulfil();assert.equal(value.status,"fulfilled");assert.equal(value.loanId,"loan-001");assert.equal(value.version,3);assert.throws(()=>fulfilLibraryHold(assignment(),tenant,"librarian-002",{expectedVersion:2,fulfilledAt:"2026-12-02T10:06:00.000Z",reason:"Loan created"},checkout({memberId:"member-999"})),BadRequestException);});
test("cancels active holds and rejects terminal or stale transitions",()=>{const value=cancelLibraryHold(hold(),tenant,member,{expectedVersion:1,cancelledAt:"2026-12-02T10:00:00.000Z",reason:"No longer needed"});assert.equal(value.status,"cancelled");assert.throws(()=>cancelLibraryHold(value,tenant,member,{expectedVersion:2,cancelledAt:"2026-12-03T10:00:00.000Z",reason:"Again"}),ConflictException);});
test("expires ready holds only after the pickup deadline",()=>{const ready=assignment();assert.throws(()=>expireLibraryHold(ready,tenant,"system-worker",{expectedVersion:2,expiredAt:"2026-12-05T10:00:00.000Z",reason:"Pickup missed"}),ConflictException);const expired=expireLibraryHold(ready,tenant,"system-worker",{expectedVersion:2,expiredAt:"2026-12-06T10:00:00.000Z",reason:"Pickup missed"});assert.equal(expired.status,"expired");});
test("rejects cross-tenant and malformed lifecycle operations",()=>{const ready=assignment();assert.throws(()=>cancelLibraryHold(ready,"tenant-b",member,{expectedVersion:2,cancelledAt:"2026-12-03T10:00:00.000Z",reason:"Cancel"}),BadRequestException);assert.throws(()=>fulfilLibraryHold(ready,tenant,"librarian-002",{expectedVersion:2,fulfilledAt:"2026-12-02T10:06:00.000Z",reason:"Loan"},checkout({itemCopyId:"other"})),BadRequestException);});

test("snapshots hold inputs and rejects hostile reflection, accessors and hidden fields",()=>{
  const hostile=new Proxy({}, { ownKeys(){ throw new Error("reflection trap"); } });
  assert.throws(()=>createLibraryHold(hostile,tenant,member,eligibility(),policy(),[]),BadRequestException);
  const accessor={...input()};
  Object.defineProperty(accessor,"reason",{enumerable:true,get(){throw new Error("getter executed");}});
  assert.throws(()=>createLibraryHold(accessor,tenant,member,eligibility(),policy(),[]),BadRequestException);
  const hidden={...input()};
  Object.defineProperty(hidden,"reason",{value:"hidden",enumerable:false});
  assert.throws(()=>createLibraryHold(hidden,tenant,member,eligibility(),policy(),[]),BadRequestException);
  const symbolInput={...input(),[Symbol("unexpected")]:true};
  assert.throws(()=>createLibraryHold(symbolInput,tenant,member,eligibility(),policy(),[]),BadRequestException);
});

test("assignment snapshots and validates every queue entry before FIFO comparison",()=>{
  const current=hold();
  const hostile=new Proxy(current,{ownKeys(){throw new Error("queue reflection trap");}});
  assert.throws(()=>assignment(current,[hostile]),BadRequestException);
  const hidden={...current};
  Object.defineProperty(hidden,"holdId",{value:current.holdId,enumerable:false});
  assert.throws(()=>assignment(current,[hidden]),BadRequestException);
  assert.throws(()=>assignment(current,[current,{...current,holdId:"hold-002"}]),BadRequestException);
});

test("assignment rejects sparse and hostile queue arrays instead of skipping entries",()=>{
  const current=hold();
  const sparse=[];sparse.length=2;sparse[1]=current;
  assert.throws(()=>assignment(current,sparse),BadRequestException);
  const hostileArray=new Proxy([current],{getOwnPropertyDescriptor(){throw new Error("array reflection trap");}});
  assert.throws(()=>assignment(current,hostileArray),BadRequestException);
});

\ntest("rejects Proxy evidence before executing reflection traps",()=>{
  let invoked=false;
  const hostileInput=new Proxy(input(),{ownKeys(){invoked=true;throw new Error("trap");},getPrototypeOf(){invoked=true;throw new Error("trap");}});
  assert.throws(()=>createLibraryHold(hostileInput,tenant,member,eligibility(),policy(),[]),BadRequestException);
  const hostileEligibility=new Proxy(eligibility(),{ownKeys(){invoked=true;throw new Error("trap");}});
  assert.throws(()=>createLibraryHold(input(),tenant,member,hostileEligibility,policy(),[]),BadRequestException);
  const hostileQueue=new Proxy([hold()],{getOwnPropertyDescriptor(){invoked=true;throw new Error("trap");}});
  assert.throws(()=>assignLibraryHold(hold(),tenant,"librarian-001",{expectedVersion:1,assignedAt:"2026-12-02T10:00:00.000Z",reason:"Assign"},hostileQueue,{tenantId:tenant,itemId:item,itemCopyId:"copy-001",available:true},policy()),BadRequestException);
  const hostileCurrent=new Proxy(hold(),{get(){invoked=true;throw new Error("trap");}});
  assert.throws(()=>assignLibraryHold(hostileCurrent,tenant,"librarian-001",{expectedVersion:1,assignedAt:"2026-12-02T10:00:00.000Z",reason:"Assign"},[hold()],{tenantId:tenant,itemId:item,itemCopyId:"copy-001",available:true},policy()),BadRequestException);
  assert.equal(invoked,false);
});
