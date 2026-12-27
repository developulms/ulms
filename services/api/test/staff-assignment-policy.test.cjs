const test=require("node:test");
const assert=require("node:assert/strict");
const {BadRequestException}=require("@nestjs/common");
const {validateStaffAssignment}=require("../dist/people/staff-assignment-policy");
const start="2027-01-10T09:00:00.000Z",end="2027-01-10T10:00:00.000Z";
const input=(overrides={})=>({tenantId:"tenant-a",assignmentId:"assignment-001",staffId:"staff-001",roleId:"lecturer",startsAt:start,endsAt:end,assignedBy:"scheduler-admin",reason:"Semester teaching assignment",...overrides});
const availability=[{tenantId:"tenant-a",staffId:"staff-001",startsAt:"2027-01-10T08:00:00.000Z",endsAt:"2027-01-10T12:00:00.000Z",kind:"available"}];
const assignment=(overrides={})=>({tenantId:"tenant-a",assignmentId:"existing-001",staffId:"staff-001",startsAt:"2027-01-10T10:00:00.000Z",endsAt:"2027-01-10T11:00:00.000Z",status:"scheduled",...overrides});
test("accepts an assignment contained by staff availability and returns immutable version one",()=>{const result=validateStaffAssignment(input(),availability,[]);assert.equal(result.status,"scheduled");assert.equal(result.version,1);assert.ok(Object.isFrozen(result));});
test("uses half-open intervals so adjacent assignments do not conflict",()=>{assert.doesNotThrow(()=>validateStaffAssignment(input(),availability,[assignment()]));});
test("rejects overlaps with scheduled assignments for the same staff member",()=>{assert.throws(()=>validateStaffAssignment(input(),availability,[assignment({startsAt:"2027-01-10T09:30:00.000Z",endsAt:"2027-01-10T10:30:00.000Z"})]),BadRequestException);});
test("ignores other staff and completed or cancelled assignments for overlap checks",()=>{assert.doesNotThrow(()=>validateStaffAssignment(input(),availability,[assignment({staffId:"staff-002"}),assignment({assignmentId:"done-001",status:"completed",startsAt:"2027-01-10T09:30:00.000Z"}),assignment({assignmentId:"cancelled-001",status:"cancelled",startsAt:"2027-01-10T09:30:00.000Z"})]));});
test("requires full availability containment and rejects unavailable windows",()=>{assert.throws(()=>validateStaffAssignment(input({startsAt:"2027-01-10T07:30:00.000Z"}),availability,[]),BadRequestException);assert.throws(()=>validateStaffAssignment(input(),[...availability,{tenantId:"tenant-a",staffId:"staff-001",startsAt:"2027-01-10T09:45:00.000Z",endsAt:"2027-01-10T10:15:00.000Z",kind:"unavailable"}],[]),BadRequestException);});
test("rejects cross-tenant, cross-staff, duplicate IDs and invalid existing records",()=>{assert.throws(()=>validateStaffAssignment(input(),[{...availability[0],tenantId:"tenant-b"}],[]),BadRequestException);assert.throws(()=>validateStaffAssignment(input(),[{...availability[0],staffId:"staff-002"}],[]),BadRequestException);assert.throws(()=>validateStaffAssignment(input(),availability,[assignment({assignmentId:"assignment-001"})]),BadRequestException);assert.throws(()=>validateStaffAssignment(input(),availability,[assignment({tenantId:"tenant-b"})]),BadRequestException);});
test("rejects malformed intervals, timestamps, identifiers, reasons and unexpected fields",()=>{for(const change of [{startsAt:end},{endsAt:start},{startsAt:"tomorrow"},{staffId:""},{reason:" "},{unexpected:true}])assert.throws(()=>validateStaffAssignment(input(change),availability,[]),BadRequestException);assert.throws(()=>validateStaffAssignment(input(),[],[]),BadRequestException);});

test("rejects accessors without invoking them across assignment and availability inputs",()=>{
 let invoked=false;
 const unsafe=input();
 Object.defineProperty(unsafe,"staffId",{enumerable:true,get(){invoked=true;return "staff-001";}});
 assert.throws(()=>validateStaffAssignment(unsafe,availability,[]),BadRequestException);
 assert.equal(invoked,false);
 const unsafeWindow={...availability[0]};
 Object.defineProperty(unsafeWindow,"kind",{enumerable:true,get(){invoked=true;return "available";}});
 assert.throws(()=>validateStaffAssignment(input(),[unsafeWindow],[]),BadRequestException);
 assert.equal(invoked,false);
});
test("rejects symbol, inherited, sparse and custom-property payloads",()=>{
 assert.throws(()=>validateStaffAssignment({...input(),[Symbol("hidden")]:"value"},availability,[]),BadRequestException);
 assert.throws(()=>validateStaffAssignment(Object.assign(Object.create({tenantId:"tenant-a"}),input()),availability,[]),BadRequestException);
 const sparse=availability.slice(); sparse.length=2;
 assert.throws(()=>validateStaffAssignment(input(),sparse,[]),BadRequestException);
 const extra=availability.slice(); extra.metadata="unexpected";
 assert.throws(()=>validateStaffAssignment(input(),extra,[]),BadRequestException);
 assert.throws(()=>validateStaffAssignment(input(),[{...availability[0],secret:"hidden"}],[]),BadRequestException);
});
test("rejects accessor-backed existing assignments without invoking getters",()=>{
 let invoked=false;
 const unsafe={...assignment()};
 Object.defineProperty(unsafe,"status",{enumerable:true,get(){invoked=true;return "scheduled";}});
 assert.throws(()=>validateStaffAssignment(input(),availability,[unsafe]),BadRequestException);
 assert.equal(invoked,false);
});


test("rejects proxy-backed assignment records and arrays before invoking reflection traps",()=>{
 let trapCalls=0;
 const hostileInput=new Proxy(input(),{getPrototypeOf(){trapCalls+=1;throw new Error("prototype trap");}});
 assert.throws(()=>validateStaffAssignment(hostileInput,availability,[]),BadRequestException);
 assert.equal(trapCalls,0);
 const hostileAvailability=new Proxy(availability,{ownKeys(){trapCalls+=1;throw new Error("array keys trap");}});
 assert.throws(()=>validateStaffAssignment(input(),hostileAvailability,[]),BadRequestException);
 assert.equal(trapCalls,0);
 const hostileWindow=new Proxy(availability[0],{getOwnPropertyDescriptor(){trapCalls+=1;throw new Error("window descriptor trap");}});
 assert.throws(()=>validateStaffAssignment(input(),[hostileWindow],[]),BadRequestException);
 assert.equal(trapCalls,0);
 const hostileExisting=new Proxy([assignment()],{getPrototypeOf(){trapCalls+=1;throw new Error("existing array prototype trap");}});
 assert.throws(()=>validateStaffAssignment(input(),availability,hostileExisting),BadRequestException);
 assert.equal(trapCalls,0);
});
