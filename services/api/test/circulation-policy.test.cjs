const test=require("node:test");
const assert=require("node:assert/strict");
const {BadRequestException,ConflictException}=require("@nestjs/common");
const {checkoutLibraryLoan,renewLibraryLoan,returnLibraryLoan,markLibraryLoanLost}=require("../dist/library/circulation-policy");
const tenant="tenant-a",member="member-001",copy="copy-001";
const eligibility=(overrides={})=>({tenantId:tenant,memberId:member,eligible:true,...overrides});
const availability=(overrides={})=>({tenantId:tenant,itemCopyId:copy,available:true,...overrides});
const policy=(overrides={})=>({tenantId:tenant,policyId:"loan-policy-v1",maxLoanDays:30,maxRenewals:2,...overrides});
const checkoutInput=(overrides={})=>({loanId:"loan-001",memberId:member,itemCopyId:copy,checkedOutAt:"2026-12-01T10:00:00.000Z",dueAt:"2026-12-15T10:00:00.000Z",checkedOutBy:"librarian-001",idempotencyKey:"checkout-key-001",reason:"Semester lending",...overrides});
const loan=()=>checkoutLibraryLoan(checkoutInput(),tenant,eligibility(),availability(),policy());

test("checks out an available copy for an eligible member and freezes history",()=>{const value=loan();assert.equal(value.tenantId,tenant);assert.equal(value.state,"active");assert.equal(value.version,1);assert.equal(value.renewalCount,0);assert.ok(Object.isFrozen(value)&&Object.isFrozen(value.events)&&Object.isFrozen(value.events[0]));});
test("rejects cross-tenant, ineligible member, unavailable copy and mismatched policy",()=>{assert.throws(()=>checkoutLibraryLoan(checkoutInput(), "tenant-b",eligibility(),availability(),policy()),BadRequestException);assert.throws(()=>checkoutLibraryLoan(checkoutInput(),tenant,eligibility({eligible:false,reason:"Membership suspended"}),availability(),policy()),BadRequestException);assert.throws(()=>checkoutLibraryLoan(checkoutInput(),tenant,eligibility(),availability({available:false}),policy()),BadRequestException);assert.throws(()=>checkoutLibraryLoan(checkoutInput(),tenant,eligibility(),availability({tenantId:"tenant-b"}),policy()),BadRequestException);assert.throws(()=>checkoutLibraryLoan(checkoutInput(),tenant,eligibility(),availability(),policy({tenantId:"tenant-b"})),BadRequestException);});
test("enforces due-date bounds, positive loan policy and strict checkout fields",()=>{assert.throws(()=>checkoutLibraryLoan(checkoutInput({dueAt:"2027-01-15T10:00:00.000Z"}),tenant,eligibility(),availability(),policy()),BadRequestException);assert.throws(()=>checkoutLibraryLoan(checkoutInput({dueAt:"2026-11-30T10:00:00.000Z"}),tenant,eligibility(),availability(),policy()),BadRequestException);assert.throws(()=>checkoutLibraryLoan(checkoutInput(),tenant,eligibility(),availability(),policy({maxLoanDays:0})),BadRequestException);assert.throws(()=>checkoutLibraryLoan({...checkoutInput(),tenantId:"tenant-b"},tenant,eligibility(),availability(),policy()),BadRequestException);});
test("renews only eligible active loans with no pending holds and a fresh version",()=>{const current=loan();const renewed=renewLibraryLoan(current,tenant,{expectedVersion:1,renewedAt:"2026-12-10T10:00:00.000Z",newDueAt:"2026-12-25T10:00:00.000Z",renewedBy:"librarian-002",reason:"No competing holds"},eligibility(),{tenantId:tenant,itemCopyId:copy,hasPendingHold:false},policy());assert.equal(renewed.renewalCount,1);assert.equal(renewed.version,2);assert.equal(renewed.dueAt,"2026-12-25T10:00:00.000Z");});
test("rejects renewals for holds, overdue loans, renewal limit and stale versions",()=>{const current=loan();const args={expectedVersion:1,renewedAt:"2026-12-10T10:00:00.000Z",newDueAt:"2026-12-25T10:00:00.000Z",renewedBy:"librarian-002",reason:"Renewal"};assert.throws(()=>renewLibraryLoan(current,tenant,args,eligibility(),{tenantId:tenant,itemCopyId:copy,hasPendingHold:true},policy()),BadRequestException);assert.throws(()=>renewLibraryLoan(current,tenant,{...args,renewedAt:"2026-12-16T10:00:00.000Z"},eligibility(),{tenantId:tenant,itemCopyId:copy,hasPendingHold:false},policy()),ConflictException);assert.throws(()=>renewLibraryLoan(current,tenant,{...args,expectedVersion:2},eligibility(),{tenantId:tenant,itemCopyId:copy,hasPendingHold:false},policy()),ConflictException);const maxed=Object.freeze({...current,renewalCount:2});assert.throws(()=>renewLibraryLoan(maxed,tenant,args,eligibility(),{tenantId:tenant,itemCopyId:copy,hasPendingHold:false},policy()),ConflictException);});
test("returns a loan once with optimistic version and immutable audit event",()=>{const returned=returnLibraryLoan(loan(),tenant,{expectedVersion:1,returnedAt:"2026-12-12T10:00:00.000Z",returnedBy:"librarian-003",reason:"Item returned"});assert.equal(returned.state,"returned");assert.equal(returned.version,2);assert.equal(returned.events[1].type,"returned");assert.throws(()=>returnLibraryLoan(returned,tenant,{expectedVersion:2,returnedAt:"2026-12-13T10:00:00.000Z",returnedBy:"librarian-003",reason:"Repeat"}),ConflictException);});
test("marks a loan lost without generating a financial charge",()=>{const lost=markLibraryLoanLost(loan(),tenant,{expectedVersion:1,lostAt:"2026-12-14T10:00:00.000Z",reportedBy:"librarian-001",reason:"Member reported loss"});assert.equal(lost.state,"lost");assert.equal(lost.events[1].type,"marked_lost");assert.equal("fineAmountMinor" in lost,false);});
test("rejects cross-tenant lifecycle changes and invalid event timestamps/reasons",()=>{const current=loan();assert.throws(()=>returnLibraryLoan(current,"tenant-b",{expectedVersion:1,returnedAt:"2026-12-12T10:00:00.000Z",returnedBy:"librarian-003",reason:"Return"}),BadRequestException);assert.throws(()=>markLibraryLoanLost(current,tenant,{expectedVersion:1,lostAt:"2026-11-30T10:00:00.000Z",reportedBy:"librarian-001",reason:"Lost"}),BadRequestException);assert.throws(()=>returnLibraryLoan(current,tenant,{expectedVersion:1,returnedAt:"2026-12-12T10:00:00.000Z",returnedBy:"librarian-003",reason:" "}),BadRequestException);});

test("rejects inherited, symbol and non-enumerable circulation command fields",()=>{
  const inherited=Object.assign(Object.create({reason:"inherited"}),checkoutInput()); delete inherited.reason;
  assert.throws(()=>checkoutLibraryLoan(inherited,tenant,eligibility(),availability(),policy()),BadRequestException);
  const symbol=checkoutInput(); symbol[Symbol("hidden")]="unexpected";
  assert.throws(()=>checkoutLibraryLoan(symbol,tenant,eligibility(),availability(),policy()),BadRequestException);
  const hidden=checkoutInput(); Object.defineProperty(hidden,"reason",{value:"Semester lending",enumerable:false});
  assert.throws(()=>checkoutLibraryLoan(hidden,tenant,eligibility(),availability(),policy()),BadRequestException);
});
test("rejects accessor-backed circulation evidence without invoking getters",()=>{
  let invoked=false; const input=checkoutInput();
  Object.defineProperty(input,"dueAt",{enumerable:true,get(){invoked=true;return "2026-12-15T10:00:00.000Z";}});
  assert.throws(()=>checkoutLibraryLoan(input,tenant,eligibility(),availability(),policy()),BadRequestException);
  assert.equal(invoked,false);
});
test("fails closed on proxy reflection and snapshots data without property reads",()=>{
  const hostile=new Proxy(checkoutInput(),{ownKeys(){throw new Error("reflection blocked");}});
  assert.throws(()=>checkoutLibraryLoan(hostile,tenant,eligibility(),availability(),policy()),BadRequestException);
  const proxy=new Proxy(checkoutInput(),{get(target,key,receiver){if(key==="dueAt")throw new Error("getter must not run");return Reflect.get(target,key,receiver);}});
  assert.equal(checkoutLibraryLoan(proxy,tenant,eligibility(),availability(),policy()).dueAt,"2026-12-15T10:00:00.000Z");
});

test("fails closed on revoked proxy circulation commands",()=>{
  const revoked=Proxy.revocable(checkoutInput(),{});
  revoked.revoke();
  assert.throws(()=>checkoutLibraryLoan(revoked.proxy,tenant,eligibility(),availability(),policy()),BadRequestException);
});

\ntest("rejects Proxy evidence before executing reflection traps",()=>{
  let invoked=false;
  const hostileCommand=new Proxy(checkoutInput(),{ownKeys(){invoked=true;throw new Error("trap");},getPrototypeOf(){invoked=true;throw new Error("trap");}});
  assert.throws(()=>checkoutLibraryLoan(hostileCommand,tenant,eligibility(),availability(),policy()),BadRequestException);
  const hostileEligibility=new Proxy(eligibility(),{ownKeys(){invoked=true;throw new Error("trap");}});
  assert.throws(()=>checkoutLibraryLoan(checkoutInput(),tenant,hostileEligibility,availability(),policy()),BadRequestException);
  const hostileCurrent=new Proxy(loan(),{get(){invoked=true;throw new Error("trap");}});
  assert.throws(()=>returnLibraryLoan(hostileCurrent,tenant,{expectedVersion:1,returnedAt:"2026-12-12T10:00:00.000Z",returnedBy:"librarian-003",reason:"Return"}),BadRequestException);
  assert.equal(invoked,false);
});
