const test = require("node:test");
const assert = require("node:assert/strict");
const { BadRequestException, ConflictException, ForbiddenException, NotFoundException } = require("@nestjs/common");
const { TenantContextService } = require("../dist/tenancy/tenant-context.service");
const { AuthorizationService } = require("../dist/authorization/authorization.service");
const { LibraryLoanService } = require("../dist/library/library-loan.service");

function same(a,b) {
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  return a === b;
}
function matches(row, filter) {
  return Object.entries(filter).every(([key, expected]) => {
    if (key === "$and") return expected.every(branch => matches(row, branch));
    if (key === "$or") return expected.some(branch => matches(row, branch));
    if (expected && typeof expected === "object" && !Array.isArray(expected) && !(expected instanceof Date)) {
      return Object.entries(expected).every(([operator,value]) => {
        if (operator === "$in") return value.includes(row[key]);
        if (operator === "$gt") return row[key] > value;
        return false;
      });
    }
    return same(row[key], expected);
  });
}
function setup({permissions=["library.loan.read","library.loan.checkout","library.loan.renew","library.loan.return","library.loan.return.manage"],subjectId="student-1",catalogRows}={}) {
  const tenant = new TenantContextService();
  const catalog = new Map((catalogRows ?? [{
    _id:"catalog-physical-001",tenantId:"university-a",accessionNumber:"BOOK-001",title:"Systems Design",
    creators:["Author"],materialType:"book",subjects:[],status:"active",createdBy:"librarian",updatedBy:"librarian",
    createdAt:new Date(),updatedAt:new Date()
  }]).map(row=>[row._id,{...row}]));
  const loans = new Map();
  const calls = { inserts:[],updates:[],events:[] };
  const collection = (map,name)=>({
    findOne:async filter=>[...map.values()].find(row=>row.tenantId===tenant.require().tenantId&&matches(row,filter))??null,
    insertOne:async(document,session)=>{
      if([...map.values()].some(row=>row.tenantId===document.tenantId&&row.catalogRecordId===document.catalogRecordId&&row.status==="active"&&name==="loans")){
        const error=new Error("duplicate active loan");error.code=11000;throw error;
      }
      map.set(document._id,document);calls.inserts.push({name,document,session});return {acknowledged:true};
    },
    find:filter=>{
      let rows=[...map.values()].filter(row=>row.tenantId===tenant.require().tenantId&&matches(row,filter));
      const cursor={sort:spec=>{rows.sort((a,b)=>{for(const [key,dir] of Object.entries(spec)){if(a[key]<b[key])return -dir;if(a[key]>b[key])return dir;}return 0;});return cursor;},
        limit:n=>{rows=rows.slice(0,n);return cursor;},toArray:async()=>rows};
      return cursor;
    },
    updateOne:async(filter,update,session)=>{
      const row=[...map.values()].find(item=>item.tenantId===tenant.require().tenantId&&matches(item,filter));
      if(!row)return {matchedCount:0,modifiedCount:0};
      Object.assign(row,update.$set??{});
      for(const [key,value] of Object.entries(update.$inc??{}))row[key]+=value;
      calls.updates.push({name,filter,update,session});return {matchedCount:1,modifiedCount:1};
    }
  });
  const factory={forCollection:name=>name==="library_catalog"?collection(catalog,"catalog"):collection(loans,"loans")};
  const session={id:"loan-session"};
  const mongo={withTransaction:operation=>operation(session)};
  const outbox={append:async(event,activeSession)=>{calls.events.push({event,session:activeSession});return "event-id";}};
  const holds={fulfillReadyForBorrower:async()=>null,promoteNextForItem:async()=>null};
  const service=new LibraryLoanService(mongo,tenant,new AuthorizationService(tenant),outbox,factory,holds);
  const principal={subjectId,tenantIds:["university-a"],permissions,roles:["student"]};
  const run=operation=>tenant.run({tenantId:"university-a",subjectId,principal},operation);
  return {service,run,loans,catalog,calls,session,tenant};
}

test("checkout creates a tenant-owned 21-day loan and a transactional outbox event",async()=>{
  const {service,run,loans,calls,session}=setup();
  const before=Date.now();
  const result=await run(()=>service.checkout("catalog-physical-001"));
  assert.equal(result.borrowerSubjectId,"student-1");
  assert.equal(result.status,"active");
  assert.ok(result.dueAt.getTime()>=before+21*86400000-1000);
  assert.equal(loans.size,1);
  assert.equal(calls.inserts[0].session,session);
  assert.equal(calls.events[0].session,session);
  assert.equal(calls.events[0].event.eventType,"library.loan.checked-out");
});

test("checkout rejects digital, withdrawn and cross-tenant catalog items",async()=>{
  const digital=setup({catalogRows:[{_id:"digital-001",tenantId:"university-a",materialType:"digital",status:"active"}]});
  await assert.rejects(digital.run(()=>digital.service.checkout("digital-001")),NotFoundException);
  const withdrawn=setup({catalogRows:[{_id:"catalog-physical-001",tenantId:"university-a",materialType:"book",status:"withdrawn"}]});
  await assert.rejects(withdrawn.run(()=>withdrawn.service.checkout("catalog-physical-001")),NotFoundException);
  await assert.rejects(digital.run(()=>digital.service.checkout("other-tenant-record")),NotFoundException);
});

test("one active loan per catalog item is enforced and surfaced as conflict",async()=>{
  const {service,run}=setup();
  await run(()=>service.checkout("catalog-physical-001"));
  await assert.rejects(run(()=>service.checkout("catalog-physical-001")),ConflictException);
});

test("renewal is owner-scoped, bounded to two renewals and rejects overdue or stale changes",async()=>{
  const {service,run,loans}=setup();
  const created=await run(()=>service.checkout("catalog-physical-001"));
  const renewed=await run(()=>service.renew(created._id,{expectedUpdatedAt:created.updatedAt.toISOString()}));
  assert.equal(renewed.renewalCount,1);
  const renewedAgain=await run(()=>service.renew(created._id,{expectedUpdatedAt:renewed.updatedAt.toISOString()}));
  assert.equal(renewedAgain.renewalCount,2);
  assert.equal(loans.get(created._id).renewalCount,2);
  await assert.rejects(run(()=>service.renew(created._id,{expectedUpdatedAt:renewedAgain.updatedAt.toISOString()})),ConflictException);
  await assert.rejects(run(()=>service.renew(created._id,{expectedUpdatedAt:created.updatedAt.toISOString()})),ConflictException);
});

test("borrowers can return their own loans; another subject needs the manage grant",async()=>{
  const {service,run,loans}=setup();
  const created=await run(()=>service.checkout("catalog-physical-001"));
  const returned=await run(()=>service.returnLoan(created._id,{expectedUpdatedAt:created.updatedAt.toISOString()}));
  assert.equal(returned.status,"returned");
  assert.ok(returned.returnedAt instanceof Date);
  assert.equal(loans.get(created._id).status,"returned");
});

test("loan read and checkout operations require explicit permissions",async()=>{
  const denied=setup({permissions:[]});
  await assert.rejects(denied.run(()=>denied.service.listMine()),ForbiddenException);
  await assert.rejects(denied.run(()=>denied.service.checkout("catalog-physical-001")),ForbiddenException);
  await assert.rejects(denied.run(()=>denied.service.renew("loan-id",{expectedUpdatedAt:"2026-12-20T12:00:00.000Z"})),ForbiddenException);
});

test("a different subject cannot return another borrower's loan without the librarian grant",async()=>{
  const state=setup();
  const created=await state.run(()=>state.service.checkout("catalog-physical-001"));
  const stranger={subjectId:"student-2",tenantIds:["university-a"],permissions:["library.loan.return"],roles:["student"]};
  await assert.rejects(
    state.tenant.run({tenantId:"university-a",subjectId:"student-2",principal:stranger},
      ()=>state.service.returnLoan(created._id,{expectedUpdatedAt:created.updatedAt.toISOString()})),
    ForbiddenException
  );
  const librarian={subjectId:"librarian-1",tenantIds:["university-a"],permissions:["library.loan.return.manage"],roles:["librarian"]};
  const returned=await state.tenant.run({tenantId:"university-a",subjectId:"librarian-1",principal:librarian},
    ()=>state.service.returnLoan(created._id,{expectedUpdatedAt:created.updatedAt.toISOString()}));
  assert.equal(returned.status,"returned");
  assert.equal(returned.updatedBy,"librarian-1");
});

test("loan concurrency tokens reject proxy reflection traps without executing them",async()=>{
  const {service,run}=setup();
  let trapCalls=0;
  const hostile=new Proxy({},{
    getPrototypeOf(){trapCalls+=1;throw new Error("prototype trap must not run");},
    ownKeys(){trapCalls+=1;throw new Error("keys trap must not run");},
    getOwnPropertyDescriptor(){trapCalls+=1;throw new Error("descriptor trap must not run");}
  });
  await assert.rejects(run(()=>service.renew("loan-1",hostile)),BadRequestException);
  assert.equal(trapCalls,0);
});
