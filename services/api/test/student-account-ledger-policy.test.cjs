const test=require("node:test");
const assert=require("node:assert/strict");
const {BadRequestException}=require("@nestjs/common");
const {appendStudentLedgerEntry}=require("../dist/finance/student-account-ledger-policy");
const entry=(overrides={})=>({entryId:"entry-001",tenantId:"tenant-a",accountId:"student-account-001",currency:"EUR",direction:"debit",amountMinor:125000,sourceType:"fee_charge",sourceId:"fee-schedule-v1",idempotencyKey:"billing-run-001",effectiveAt:"2026-12-01T00:00:00.000Z",recordedAt:"2026-12-02T00:00:00.000Z",actorId:"billing-worker",reason:"Published fee schedule charge",...overrides});
test("appends immutable minor-unit entries and computes debit-credit balance",()=>{const charge=appendStudentLedgerEntry(null,entry());const paid=appendStudentLedgerEntry(charge,entry({entryId:"entry-002",direction:"credit",amountMinor:50000,sourceType:"payment",sourceId:"payment-001",idempotencyKey:"payment-event-001",reason:"Payment settled"}));assert.equal(paid.balanceMinor,75000);assert.equal(paid.entries.length,2);assert.ok(Object.isFrozen(paid)&&Object.isFrozen(paid.entries)&&Object.isFrozen(paid.entries[0]));});
test("allows credit balances but rejects unsafe balance arithmetic",()=>{const credit=appendStudentLedgerEntry(null,entry({direction:"credit",sourceType:"payment",amountMinor:200000}));assert.equal(credit.balanceMinor,-200000);const near=appendStudentLedgerEntry(null,entry({amountMinor:Number.MAX_SAFE_INTEGER}));assert.throws(()=>appendStudentLedgerEntry(near,entry({entryId:"entry-002",idempotencyKey:"second-charge",amountMinor:1})),BadRequestException);});
test("rejects duplicate IDs and idempotency keys",()=>{const first=appendStudentLedgerEntry(null,entry());assert.throws(()=>appendStudentLedgerEntry(first,entry({entryId:"entry-002"})),BadRequestException);assert.throws(()=>appendStudentLedgerEntry(first,entry({idempotencyKey:"other-key"})),BadRequestException);});
test("rejects scope changes and malformed money",()=>{const first=appendStudentLedgerEntry(null,entry());for(const change of [{tenantId:"tenant-b"},{accountId:"account-b"},{currency:"USD"},{amountMinor:0},{amountMinor:1.5},{amountMinor:-1},{direction:"refund"},{currency:"eur"},{currency:"ZZZ"},{unexpected:true}])assert.throws(()=>appendStudentLedgerEntry(first,entry({entryId:"entry-002",idempotencyKey:"key-002",...change})),BadRequestException);});
test("rejects unsupported ISO 4217 currency codes in new and historical ledger state",()=>{assert.throws(()=>appendStudentLedgerEntry(null,entry({currency:"ZZZ"})),BadRequestException);const valid=appendStudentLedgerEntry(null,entry());const forged={...valid,currency:"ZZZ",entries:valid.entries.map(item=>({...item,currency:"ZZZ"}))};assert.throws(()=>appendStudentLedgerEntry(forged,entry({entryId:"entry-002",idempotencyKey:"second-entry",currency:"ZZZ"})),BadRequestException);});
test("reverses an entry once with an exact opposite amount",()=>{const charge=appendStudentLedgerEntry(null,entry());const reversed=appendStudentLedgerEntry(charge,entry({entryId:"entry-reversal",direction:"credit",sourceType:"reversal",sourceId:"entry-001",idempotencyKey:"reverse-001",reversesEntryId:"entry-001",reason:"Correcting duplicate charge"}));assert.equal(reversed.balanceMinor,0);assert.throws(()=>appendStudentLedgerEntry(reversed,entry({entryId:"entry-reversal-2",direction:"credit",sourceType:"reversal",sourceId:"entry-001",idempotencyKey:"reverse-002",reversesEntryId:"entry-001",reason:"Second reversal"})),BadRequestException);assert.throws(()=>appendStudentLedgerEntry(charge,entry({entryId:"entry-bad",direction:"credit",sourceType:"reversal",sourceId:"entry-001",idempotencyKey:"reverse-bad",amountMinor:1,reversesEntryId:"entry-001",reason:"Incorrect reversal"})),BadRequestException);});
test("requires valid timeline, actor, reason and reversal source",()=>{for(const change of [{effectiveAt:"tomorrow"},{effectiveAt:"2026-12-03T00:00:00.000Z"},{actorId:""},{reason:" "},{sourceId:""},{sourceType:"reversal"}])assert.throws(()=>appendStudentLedgerEntry(null,entry(change)),BadRequestException);});
test("rejects inherited, symbol and non-enumerable ledger fields",()=>{
  const inherited=Object.assign(Object.create({tenantId:"tenant-a"}),entry());
  delete inherited.tenantId;
  assert.throws(()=>appendStudentLedgerEntry(null,inherited),BadRequestException);
  const symbol=entry(); symbol[Symbol("hidden")]="unexpected";
  assert.throws(()=>appendStudentLedgerEntry(null,symbol),BadRequestException);
  const hidden=entry(); Object.defineProperty(hidden,"actorId",{value:"billing-worker",enumerable:false});
  assert.throws(()=>appendStudentLedgerEntry(null,hidden),BadRequestException);
});
test("rejects accessor-backed ledger fields without invoking getters",()=>{
  let invoked=false; const accessor=entry();
  Object.defineProperty(accessor,"amountMinor",{enumerable:true,get(){invoked=true;return 125000;}});
  assert.throws(()=>appendStudentLedgerEntry(null,accessor),BadRequestException);
  assert.equal(invoked,false);
});
test("fails closed on hostile ledger proxies and snapshots values without property reads",()=>{
  const hostile=new Proxy(entry(),{ownKeys(){throw new Error("reflection blocked");}});
  assert.throws(()=>appendStudentLedgerEntry(null,hostile),BadRequestException);
  const proxy=new Proxy(entry(),{get(target,key,receiver){if(key==="amountMinor")throw new Error("getter must not run");return Reflect.get(target,key,receiver);}});
  const result=appendStudentLedgerEntry(null,proxy);
  assert.equal(result.entries[0].amountMinor,125000);
});
test("fails closed when proxy prototype and descriptor reflection traps throw",()=>{
  const prototypeTrap=new Proxy(entry(),{getPrototypeOf(){throw new Error("prototype reflection blocked");}});
  const descriptorTrap=new Proxy(entry(),{getOwnPropertyDescriptor(){throw new Error("descriptor reflection blocked");}});
  assert.throws(()=>appendStudentLedgerEntry(null,prototypeTrap),BadRequestException);
  assert.throws(()=>appendStudentLedgerEntry(null,descriptorTrap),BadRequestException);
});
test("only explicit reversal entries may reverse a prior ledger entry",()=>{
  const charge=appendStudentLedgerEntry(null,entry());
  assert.throws(()=>appendStudentLedgerEntry(charge,entry({
    entryId:"entry-adjustment",direction:"credit",sourceType:"adjustment",sourceId:"adjustment-1",
    idempotencyKey:"adjustment-1",reversesEntryId:"entry-001",reason:"Adjustment"
  })),BadRequestException);
});

test("fails closed on revoked proxy ledger commands",()=>{
  const revoked=Proxy.revocable(entry(),{});
  revoked.revoke();
  assert.throws(()=>appendStudentLedgerEntry(null,revoked.proxy),BadRequestException);
});

test("rejects hostile or forged current ledger state before appending",()=>{
  const valid=appendStudentLedgerEntry(null,entry());
  let getterInvoked=false;
  const accessor={...valid};
  Object.defineProperty(accessor,"balanceMinor",{enumerable:true,get(){getterInvoked=true;return valid.balanceMinor;}});
  assert.throws(()=>appendStudentLedgerEntry(accessor,entry({entryId:"entry-002",idempotencyKey:"second-entry"})),BadRequestException);
  assert.equal(getterInvoked,false);
  const hostile=new Proxy(valid,{ownKeys(){throw new Error("ledger reflection blocked");}});
  assert.throws(()=>appendStudentLedgerEntry(hostile,entry({entryId:"entry-002",idempotencyKey:"second-entry"})),BadRequestException);
  assert.throws(()=>appendStudentLedgerEntry({...valid,balanceMinor:valid.balanceMinor+1},entry({entryId:"entry-002",idempotencyKey:"second-entry"})),BadRequestException);
  assert.throws(()=>appendStudentLedgerEntry({...valid,tenantId:"tenant-other"},entry({entryId:"entry-002",idempotencyKey:"second-entry"})),BadRequestException);
});
test("detaches current ledger entries and validates historical reversal integrity",()=>{
  const valid=appendStudentLedgerEntry(null,entry());
  const mutable={...valid,entries:valid.entries.map(item=>({...item}))};
  const appended=appendStudentLedgerEntry(mutable,entry({entryId:"entry-002",direction:"credit",sourceType:"payment",sourceId:"payment-002",idempotencyKey:"payment-002",reason:"Payment settled"}));
  mutable.entries[0].amountMinor=1;
  assert.equal(appended.entries[0].amountMinor,125000);
  const badHistory={...valid,entries:[{...valid.entries[0],sourceType:"reversal"}]};
  assert.throws(()=>appendStudentLedgerEntry(badHistory,entry({entryId:"entry-002",idempotencyKey:"second-entry"})),BadRequestException);
});

test("rejects decorated or subclassed historical entry arrays",()=>{
  const valid=appendStudentLedgerEntry(null,entry());
  const decorated=[...valid.entries];
  Object.setPrototypeOf(decorated,{});
  assert.throws(()=>appendStudentLedgerEntry({...valid,entries:decorated},entry({entryId:"entry-002",idempotencyKey:"second-entry"})),BadRequestException);
  const withHidden=[...valid.entries];
  Object.defineProperty(withHidden,"unexpected",{value:true,enumerable:false});
  assert.throws(()=>appendStudentLedgerEntry({...valid,entries:withHidden},entry({entryId:"entry-002",idempotencyKey:"second-entry"})),BadRequestException);
});
