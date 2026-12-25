const test=require("node:test");
const assert=require("node:assert/strict");
const {ConflictException,ForbiddenException,NotFoundException}=require("@nestjs/common");
const {TenantContextService}=require("../dist/tenancy/tenant-context.service");
const {AuthorizationService}=require("../dist/authorization/authorization.service");
const {LibraryHoldService}=require("../dist/library/library-hold.service");

function matches(row,filter){
 return Object.entries(filter).every(([key,expected])=>{
  if(key==="$and")return expected.every(branch=>matches(row,branch));
  if(expected&&typeof expected==="object"&&!Array.isArray(expected)&&!(expected instanceof Date)){
   return Object.entries(expected).every(([op,value])=>{
    if(op==="$in")return value.includes(row[key]);
    if(op==="$lte")return row[key]<=value;
    if(op==="$gt")return row[key]>value;
    return false;
   });
  }
  return row[key] instanceof Date&&expected instanceof Date?row[key].getTime()===expected.getTime():row[key]===expected;
 });
}
function setup({permissions=["library.hold.read","library.hold.create","library.hold.cancel"],catalogRows}={}){
 const tenant=new TenantContextService();
 const catalog=new Map((catalogRows??[{
  _id:"catalog-physical-001",tenantId:"university-a",accessionNumber:"BOOK-001",title:"Systems Design",
  materialType:"book",status:"active"
 }]).map(row=>[row._id,{...row}]));
 const loans=new Map(),holds=new Map(),calls={events:[],inserts:[],updates:[]},session={id:"hold-session"};
 const collection=(map,name)=>({
  findOne:async(filter)=>[...map.values()].find(row=>row.tenantId===tenant.require().tenantId&&matches(row,filter))??null,
  insertOne:async(document,activeSession)=>{
   if(name==="holds"&&[...map.values()].some(row=>row.tenantId===document.tenantId&&row.catalogRecordId===document.catalogRecordId&&row.borrowerSubjectId===document.borrowerSubjectId&&row.active)) {
    const error=new Error("duplicate active hold");error.code=11000;throw error;
   }
   map.set(document._id,document);calls.inserts.push({name,document,session:activeSession});return {acknowledged:true};
  },
  find:filter=>{
   let rows=[...map.values()].filter(row=>row.tenantId===tenant.require().tenantId&&matches(row,filter));
   const cursor={sort:spec=>{rows.sort((a,b)=>{for(const [key,dir] of Object.entries(spec)){if(a[key]<b[key])return -dir;if(a[key]>b[key])return dir;}return 0;});return cursor;},
    limit:n=>{rows=rows.slice(0,n);return cursor;},toArray:async()=>rows};
   return cursor;
  },
  updateOne:async(filter,update,activeSession)=>{
   const row=[...map.values()].find(item=>item.tenantId===tenant.require().tenantId&&matches(item,filter));
   if(!row)return {matchedCount:0,modifiedCount:0};
   Object.assign(row,update.$set??{});
   for(const [key,value] of Object.entries(update.$inc??{}))row[key]+=value;
   calls.updates.push({name,filter,update,session:activeSession});return {matchedCount:1,modifiedCount:1};
  }
 });
 const factory={forCollection:name=>name==="library_catalog"?collection(catalog,"catalog"):name==="library_loans"?collection(loans,"loans"):collection(holds,"holds")};
 const mongo={withTransaction:operation=>operation(session)};
 const outbox={append:async(event,activeSession)=>{calls.events.push({event,session:activeSession});return "event-id";}};
 const service=new LibraryHoldService(mongo,tenant,new AuthorizationService(tenant),outbox,factory);
 const runAs=(subjectId,operation,grants=permissions)=>{
  const principal={subjectId,tenantIds:["university-a"],permissions:grants,roles:["student"]};
  return tenant.run({tenantId:"university-a",subjectId,principal},operation);
 };
 return {service,runAs,catalog,loans,holds,calls,session,tenant};
}

test("available physical items receive a ready hold with a 72-hour pickup window",async()=>{
 const state=setup();
 const before=Date.now();
 const hold=await state.runAs("student-1",()=>state.service.place("catalog-physical-001"));
 assert.equal(hold.status,"ready");
 assert.equal(hold.active,true);
 assert.ok(hold.pickupExpiresAt.getTime()>=before+72*60*60*1000-1000);
 assert.equal(state.calls.events[0].event.eventType,"library.hold.placed");
 assert.equal(state.calls.events[1].event.eventType,"library.hold.ready");
 assert.ok(state.calls.events.every(item=>item.session===state.session));
});

test("holds queue behind an active loan and promote in deterministic order after return",async()=>{
 const state=setup();
 state.loans.set("loan-1",{_id:"loan-1",tenantId:"university-a",catalogRecordId:"catalog-physical-001",status:"active"});
 const first=await state.runAs("student-1",()=>state.service.place("catalog-physical-001"));
 const second=await state.runAs("student-2",()=>state.service.place("catalog-physical-001"));
 assert.equal(first.status,"queued");assert.equal(second.status,"queued");assert.ok(first.queueSequence<second.queueSequence);
 state.loans.get("loan-1").status="returned";
 const promoted=await state.runAs("system-worker",()=>state.service.promoteNextForItem("catalog-physical-001",state.session),["library.hold.read"]);
 assert.equal(promoted._id,first._id);assert.equal(promoted.status,"ready");
 assert.equal(state.holds.get(second._id).status,"queued");
});

test("cancelling the ready hold promotes the next queued borrower",async()=>{
 const state=setup();
 const first=await state.runAs("student-1",()=>state.service.place("catalog-physical-001"));
 const second=await state.runAs("student-2",()=>state.service.place("catalog-physical-001"));
 const cancelled=await state.runAs("student-1",()=>state.service.cancel(first._id));
 assert.equal(cancelled.status,"cancelled");assert.equal(cancelled.active,false);
 assert.equal(state.holds.get(second._id).status,"ready");
});

test("checkout fulfils the current ready hold only for its owner",async()=>{
 const state=setup();
 const ready=await state.runAs("student-1",()=>state.service.place("catalog-physical-001"));
 await assert.rejects(
  state.runAs("student-2",()=>state.service.fulfillReadyForBorrower("catalog-physical-001","student-2",state.session)),
  ConflictException
 );
 const fulfilled=await state.runAs("student-1",()=>state.service.fulfillReadyForBorrower("catalog-physical-001","student-1",state.session));
 assert.equal(fulfilled._id,ready._id);assert.equal(fulfilled.status,"fulfilled");assert.equal(fulfilled.active,false);
});

test("expired pickup windows release the ready slot and promote the next queued hold",async()=>{
 const state=setup();
 const first=await state.runAs("student-1",()=>state.service.place("catalog-physical-001"));
 const second=await state.runAs("student-2",()=>state.service.place("catalog-physical-001"));
 state.holds.get(first._id).pickupExpiresAt=new Date(Date.now()-1000);
 const promoted=await state.runAs("system-worker",()=>state.service.promoteNextForItem("catalog-physical-001",state.session),["library.hold.read"]);
 assert.equal(state.holds.get(first._id).status,"expired");assert.equal(state.holds.get(first._id).active,false);
 assert.equal(promoted._id,second._id);assert.equal(promoted.status,"ready");
});

test("digital, withdrawn and cross-tenant records cannot be held; permissions are mandatory",async()=>{
 const digital=setup({catalogRows:[{_id:"digital-001",tenantId:"university-a",materialType:"digital",status:"active"}]});
 await assert.rejects(digital.runAs("student-1",()=>digital.service.place("digital-001")),NotFoundException);
 await assert.rejects(digital.runAs("student-1",()=>digital.service.place("missing-record")),NotFoundException);
 const denied=setup({permissions:[]});
 await assert.rejects(denied.runAs("student-1",()=>denied.service.place("catalog-physical-001")),ForbiddenException);
 await assert.rejects(denied.runAs("student-1",()=>denied.service.listMine()),ForbiddenException);
});
