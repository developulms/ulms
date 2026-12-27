const test=require("node:test");
const assert=require("node:assert/strict");
const {BadRequestException,ConflictException}=require("@nestjs/common");
const {checkoutLibraryLoan,returnLibraryLoan,markLibraryLoanLost}=require("../dist/library/circulation-policy");
const {assessLibraryCharges}=require("../dist/library/fine-charge-policy");
const tenant="tenant-a",member="member-001",copy="copy-001";
const eligibility={tenantId:tenant,memberId:member,eligible:true};
const availability={tenantId:tenant,itemCopyId:copy,available:true};
const loanPolicy={tenantId:tenant,policyId:"loan-policy-v1",maxLoanDays:30,maxRenewals:2};
const checkout=()=>checkoutLibraryLoan({loanId:"loan-001",memberId:member,itemCopyId:copy,checkedOutAt:"2026-12-01T10:00:00.000Z",dueAt:"2026-12-15T10:00:00.000Z",checkedOutBy:"librarian-001",idempotencyKey:"checkout-key-001",reason:"Semester lending"},tenant,eligibility,availability,loanPolicy);
const policy=(overrides={})=>({tenantId:tenant,policyId:"fine-policy-v1",version:2,currency:"EUR",overdueDailyMinor:250,overdueGraceDays:1,overdueMaxMinor:2000,lostReplacementMinor:5000,damageFeeMinor:1200,effectiveFrom:"2026-01-01T00:00:00.000Z",effectiveTo:null,...overrides});
const input=(overrides={})=>({chargeId:"charge-001",loanId:"loan-001",assessedAt:"2026-12-17T10:00:00.000Z",idempotencyKey:"charge-key-0001",...overrides});
const assess=(loan,overrides={},p=policy(),condition=null)=>assessLibraryCharges(input(overrides),tenant,loan,p,condition);

test("assesses overdue charges using UTC elapsed days, grace period and minor units",()=>{const result=assess(checkout());assert.equal(result.overdueDays,1);assert.equal(result.totalMinor,250);assert.equal(result.currency,"EUR");assert.equal(result.lines[0].type,"overdue");assert.ok(Object.isFrozen(result)&&Object.isFrozen(result.lines)&&Object.isFrozen(result.lines[0]));});
test("caps overdue charges and never overflows safe integer arithmetic",()=>{const current=checkout();const result=assess(current,{assessedAt:"2026-12-30T10:00:00.000Z"},policy({overdueDailyMinor:1000,overdueGraceDays:0,overdueMaxMinor:1500}));assert.equal(result.totalMinor,1500);assert.throws(()=>assess(current,{assessedAt:"2026-12-30T10:00:00.000Z"},policy({overdueDailyMinor:Number.MAX_SAFE_INTEGER,overdueGraceDays:0,overdueMaxMinor:Number.MAX_SAFE_INTEGER})),BadRequestException);});
test("does not charge a loan that is not overdue",()=>{const result=assess(checkout(),{assessedAt:"2026-12-15T10:00:00.000Z"});assert.equal(result.overdueDays,0);assert.equal(result.totalMinor,0);assert.deepEqual(result.lines,[]);});
test("uses the immutable return event as the overdue cutoff",()=>{const returned=returnLibraryLoan(checkout(),tenant,{expectedVersion:1,returnedAt:"2026-12-17T10:00:00.000Z",returnedBy:"librarian-002",reason:"Returned to circulation"});const result=assess(returned,{assessedAt:"2026-12-18T10:00:00.000Z"});assert.equal(result.overdueDays,1);assert.equal(result.sourceLoanVersion,2);});
test("adds a replacement charge for lost items without inventing a separate lost status",()=>{const lost=markLibraryLoanLost(checkout(),tenant,{expectedVersion:1,lostAt:"2026-12-17T10:00:00.000Z",reportedBy:"librarian-001",reason:"Member reported loss"});const result=assess(lost);assert.equal(result.lines.length,2);assert.deepEqual(result.lines.map(x=>x.type),["overdue","lost_replacement"]);assert.equal(result.totalMinor,5250);});
test("adds damage charge only from tenant/copy-matched post-return inspection evidence",()=>{const returned=returnLibraryLoan(checkout(),tenant,{expectedVersion:1,returnedAt:"2026-12-16T10:00:00.000Z",returnedBy:"librarian-002",reason:"Returned for inspection"});const condition={tenantId:tenant,itemCopyId:copy,condition:"damaged",inspectedAt:"2026-12-16T11:00:00.000Z",inspectedBy:"librarian-003"};const result=assess(returned,{assessedAt:"2026-12-17T10:00:00.000Z"},policy(),condition);assert.deepEqual(result.lines.map(x=>x.type),["damage"]);assert.equal(result.totalMinor,1200);});
test("rejects foreign tenant, wrong loan, mismatched condition and malformed policy",()=>{const current=checkout();assert.throws(()=>assessLibraryCharges(input(), "tenant-b",current,policy(),null),BadRequestException);assert.throws(()=>assess(current,{loanId:"loan-other"}),BadRequestException);assert.throws(()=>assess(current,{},policy({tenantId:"tenant-b"})),BadRequestException);assert.throws(()=>assess(current,{},policy({currency:"eur"})),BadRequestException);assert.throws(()=>assess(current,{},policy({overdueDailyMinor:-1})),BadRequestException);assert.throws(()=>assess(current,{},policy({effectiveTo:"2026-01-01T00:00:00.000Z"})),BadRequestException);assert.throws(()=>assess(returnLibraryLoan(current,tenant,{expectedVersion:1,returnedAt:"2026-12-16T10:00:00.000Z",returnedBy:"librarian-002",reason:"Return"}),{},policy(),{tenantId:"tenant-b",itemCopyId:copy,condition:"damaged",inspectedAt:"2026-12-16T11:00:00.000Z",inspectedBy:"librarian-003"}),BadRequestException);});
test("fails closed when terminal loan evidence is ambiguous, stale or assessed before terminal",()=>{const returned=returnLibraryLoan(checkout(),tenant,{expectedVersion:1,returnedAt:"2026-12-16T10:00:00.000Z",returnedBy:"librarian-002",reason:"Return"});const broken={...returned,events:returned.events.filter(e=>e.type!=="returned")};assert.throws(()=>assess(broken),ConflictException);const stale={...returned,events:returned.events.map(e=>e.type==="returned"?{...e,version:1}:e)};assert.throws(()=>assess(stale),ConflictException);assert.throws(()=>assess(returned,{assessedAt:"2026-12-15T10:00:00.000Z"}),ConflictException);});


test("rejects proxy-backed charge evidence and event arrays before invoking traps",()=>{
 let invoked=false;
 const current=returnLibraryLoan(checkout(),tenant,{expectedVersion:1,returnedAt:"2026-12-16T10:00:00.000Z",returnedBy:"librarian-002",reason:"Returned for proxy evidence test"});
 const proxyInput=new Proxy(input(),{get(){invoked=true;throw new Error("charge input trap must not execute");}});
 assert.throws(()=>assessLibraryCharges(proxyInput,tenant,current,policy(),null),BadRequestException);
 assert.equal(invoked,false);
 const proxyPolicy=new Proxy(policy(),{ownKeys(){invoked=true;throw new Error("policy trap must not execute");}});
 assert.throws(()=>assessLibraryCharges(input(),tenant,current,proxyPolicy,null),BadRequestException);
 assert.equal(invoked,false);
 const proxyEvent=new Proxy(current.events[0],{get(){invoked=true;throw new Error("event trap must not execute");}});
 const proxyEventsLoan={...current,events:[proxyEvent]};
 assert.throws(()=>assess(proxyEventsLoan),BadRequestException);
 assert.equal(invoked,false);
 const proxyEvents=new Proxy([...current.events],{get(){invoked=true;throw new Error("event array trap must not execute");}});
 assert.throws(()=>assess({...current,events:proxyEvents}),BadRequestException);
 assert.equal(invoked,false);
});
