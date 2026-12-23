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

test("rejects accessor, symbol, hidden, inherited and unknown assignment fields without invoking getters",()=>{
 let invoked=false;
 const accessor=input();
 Object.defineProperty(accessor,"staffId",{enumerable:true,get(){invoked=true;return "staff-001";}});
 assert.throws(()=>validateStaffAssignment(accessor,availability,[]),BadRequestException);
 assert.equal(invoked,false);
 assert.throws(()=>validateStaffAssignment({...input(),[Symbol("hidden")]:true},availability,[]),BadRequestException);
 const hidden=input();Object.defineProperty(hidden,"tenantId",{value:"tenant-a",enumerable:false});
 assert.throws(()=>validateStaffAssignment(hidden,availability,[]),BadRequestException);
 assert.throws(()=>validateStaffAssignment(Object.assign(Object.create({tenantId:"tenant-a"}),input()),availability,[]),BadRequestException);
});

test("rejects sparse and accessor-backed availability and existing assignment arrays",()=>{
 const sparse=[...availability];sparse.length=2;
 assert.throws(()=>validateStaffAssignment(input(),sparse,[]),BadRequestException);
 let invoked=false;
 const windows=[{...availability[0]}];
 Object.defineProperty(windows[0],"startsAt",{enumerable:true,get(){invoked=true;return "2027-01-10T08:00:00.000Z";}});
 assert.throws(()=>validateStaffAssignment(input(),windows,[]),BadRequestException);
 assert.equal(invoked,false);
 const existing=[assignment()];
 Object.defineProperty(existing[0],"status",{enumerable:true,get(){invoked=true;return "scheduled";}});
 assert.throws(()=>validateStaffAssignment(input(),availability,existing),BadRequestException);
 assert.equal(invoked,false);
 const sparseExisting=[assignment()];sparseExisting.length=2;
 assert.throws(()=>validateStaffAssignment(input(),availability,sparseExisting),BadRequestException);
});
