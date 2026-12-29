const test=require("node:test");
const assert=require("node:assert/strict");
const {TenantContextService}=require("../dist/tenancy/tenant-context.service");
const {AuthorizationService}=require("../dist/authorization/authorization.service");
const {TenantMongoCollection}=require("../dist/tenancy/tenant-mongo-collection");
const {StudentAccountLedgerService}=require("../dist/finance/student-account-ledger.service");

const tenantId="university-a",subjectId="finance-officer";
const permissions=["finance.student-ledger.read","finance.student-ledger.append"];
const principal={subjectId,tenantIds:[tenantId],activeTenantId:tenantId,roles:["finance-officer"],permissions};
const payload=(overrides={})=>({currency:"EUR",direction:"debit",amountMinor:12500,sourceType:"fee_charge",sourceId:"published-fee-2027",idempotencyKey:"fee-charge-0001",effectiveAt:"2026-12-01T00:00:00.000Z",reason:"Published tuition fee charge",...overrides});

function setup(){
 const context=new TenantContextService(),rows=[],calls={transactions:[],events:[],inserts:[],updates:[],filters:[]};
 const raw={
  findOne:async filter=>{calls.filters.push(filter);return rows.find(row=>Object.entries(filter).every(([k,v])=>row[k]===v))??null;},
  insertOne:async document=>{calls.inserts.push(document);rows.push(document);return {acknowledged:true,insertedId:document._id};},
  updateOne:async(filter,update)=>{calls.updates.push({filter,update});const row=rows.find(item=>Object.entries(filter).every(([k,v])=>item[k]===v));if(!row)return {matchedCount:0,modifiedCount:0};Object.assign(row,update.$set);return {matchedCount:1,modifiedCount:1};},
  find:()=>({sort(){return this;},limit(){return this;},async toArray(){return rows;}})
 };
 const factory={forCollection(){return new TenantMongoCollection(raw,context);}};
 const session={};const mongo={withTransaction:async fn=>{calls.transactions.push(session);return fn(session);}};
 const outbox={append:async(event,active)=>calls.events.push({event,session:active})};
 const authorization=new AuthorizationService(context);
 const service=new StudentAccountLedgerService(mongo,context,authorization,outbox,factory);
 return {context,rows,calls,service};
}

test("creates a tenant-scoped immutable student ledger and appends balanced timeline entries",async()=>{
 const {context,rows,calls,service}=setup();
 const first=await context.run({tenantId,subjectId,principal},()=>service.append("student-account-001",payload()));
 assert.equal(first.balanceMinor,12500);assert.equal(first.revision,1);assert.equal(rows.length,1);
 assert.equal(rows[0].tenantId,tenantId);assert.equal(calls.inserts.length,1);
 const payment=await context.run({tenantId,subjectId,principal},()=>service.append("student-account-001",payload({direction:"credit",amountMinor:5000,sourceType:"payment",sourceId:"payment-001",idempotencyKey:"payment-event-001",reason:"Settled student payment"})));
 assert.equal(payment.balanceMinor,7500);assert.equal(payment.revision,2);assert.equal(rows[0].entries.length,2);
 assert.equal(calls.updates.length,1);assert.equal(calls.events.length,2);
 assert.ok(calls.events.every(item=>item.session===calls.transactions[0]));
 assert.ok(calls.filters.every(filter=>filter.tenantId===tenantId));
});

test("rejects duplicate idempotency keys and malformed ledger commands without posting",async()=>{
 const {context,rows,service}=setup();
 await context.run({tenantId,subjectId,principal},()=>service.append("student-account-001",payload()));
 await assert.rejects(context.run({tenantId,subjectId,principal},()=>service.append("student-account-001",payload({entryId:"ignored"}))),/unsupported or missing fields/);
 await assert.rejects(context.run({tenantId,subjectId,principal},()=>service.append("student-account-001",payload({idempotencyKey:"fee-charge-0001"}))),/Duplicate ledger entry or idempotency key/);
 assert.equal(rows[0].entries.length,1);
});

test("enforces tenant context and explicit finance ledger permissions",async()=>{
 const {context,service}=setup();
 const denied={subjectId,tenantIds:[tenantId],activeTenantId:tenantId,roles:["student"],permissions:[]};
 await assert.rejects(context.run({tenantId,subjectId,principal:denied},()=>service.list()),/lacks a required permission/);
 await assert.rejects(context.run({tenantId:"university-b",subjectId,principal:{...principal,tenantIds:["university-b"],activeTenantId:"university-b"}},()=>service.get("student-account-001")),/lacks a required permission|not found/);
});

test("rejects unsupported amounts, currency and reversal history before persistence",async()=>{
 const {context,rows,service}=setup();
 for(const change of [{amountMinor:0},{amountMinor:1.5},{currency:"ZZZ"},{direction:"credit",sourceType:"reversal"}]){
  await assert.rejects(context.run({tenantId,subjectId,principal},()=>service.append("student-account-001",payload(change))));
 }
 assert.equal(rows.length,0);
});
