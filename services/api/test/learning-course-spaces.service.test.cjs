const test=require("node:test");
const assert=require("node:assert/strict");
const {ForbiddenException,ConflictException}=require("@nestjs/common");
const {LearningService}=require("../dist/learning/learning.service");

const tenantId="tenant-a",subjectId="subject-a",studentId="student-001";
const membership={tenantId,subjectId,status:"active",roles:["student"]};
const link={tenantId,subjectId,studentResourceId:studentId,status:"ACTIVE",linkedAt:new Date("2026-01-01T00:00:00.000Z"),linkedBy:"registrar-001"};
const student={tenantId,_id:"student-record-1",resourceType:"student",resourceId:studentId,status:"active"};
const enrollment=(overrides={})=>({tenantId,_id:"enrollment-1",resourceType:"enrollment",resourceId:"enrollment-1",studentResourceId:studentId,parentResourceId:"offering-1",status:"active",...overrides});
const offering=(overrides={})=>({tenantId,_id:"offering-1",code:"CS101-2026",title:"Autumn cohort",courseId:"course-1",academicTermId:"term-2026",organizationId:"faculty-science",status:"active",gradebookGuardRevision:1,createdAt:new Date(),updatedAt:new Date(),...overrides});
const course=(overrides={})=>({tenantId,_id:"course-1",code:"CS101",title:"Introduction to Computing",description:"Core computing concepts",credits:3,status:"active",version:1,createdBy:"registrar-001",updatedBy:"registrar-001",createdAt:new Date(),updatedAt:new Date(),...overrides});
function cursor(values){return {limit(){return this;},sort(){return this;},async toArray(){return values;}};}
function makeService({enrollments=[enrollment()],offerings=[offering()],courses=[course()],membershipDoc=membership,coursePermission=true}={}){
 const calls=[];
 const collections={
  tenant_memberships:{async findOne(){return membershipDoc;}},
  tenant_student_identity_links:{find(){return cursor([link]);}},
  tenant_resource_registry:{
   async findOne(){return student;},
   find(){return cursor(enrollments);}
  },
  academic_course_offerings:{find(filter){calls.push({collection:"offerings",filter});return cursor(offerings.filter(x=>filter.status.$in.includes(x.status)&&filter._id.$in.includes(x._id)));}},
  academic_courses:{find(filter){calls.push({collection:"courses",filter});return cursor(courses.filter(x=>filter._id.$in.includes(x._id)));}}
 };
 const mongo={async withTransaction(callback){return callback({session:"session"});}};
 const tenant={require(){return {tenantId,subjectId};}};
 const auth={assertCurrentAllowed(resource,permission){calls.push({permission,resource});if(permission==="learning.assignment.self.read"&&!coursePermission)throw new ForbiddenException();}};
 const factory={forCollection(name){return collections[name];}};
 const service=new LearningService(mongo,tenant,auth,{},factory);
 return {service,calls};
}

test("returns only tenant-scoped active enrolments with active, closed or completed course offerings",async()=>{
 const {service,calls}=makeService({enrollments:[enrollment(),enrollment({_id:"enrollment-2",resourceId:"enrollment-2",parentResourceId:"offering-2"})],offerings:[offering(),offering({_id:"offering-2",code:"CS102-2026",title:"Spring cohort",courseId:"course-2",status:"completed"})],courses:[course(),course({_id:"course-2",code:"CS102",title:"Data Structures",description:undefined,credits:4})]});
 const result=await service.listMyCourseSpaces();
 assert.equal(result.limit,200);assert.equal(result.items.length,2);
 assert.deepEqual(result.items.map(x=>x.courseOfferingId),["offering-1","offering-2"]);
 assert.equal(result.items[0].courseCode,"CS101");assert.equal(result.items[0].courseCredits,3);
 assert.equal(result.items[1].courseDescription,null);assert.equal(result.items[1].offeringStatus,"completed");
 assert.ok(calls.some(x=>x.permission==="learning.assignment.self.read"));
 assert.ok(calls.some(x=>x.collection==="offerings"&&x.filter.status.$in.includes("closed")&&x.filter.status.$in.includes("completed")));
});

test("deduplicates repeated enrolments and returns an explicit empty list when no enrolments exist",async()=>{
 const {service}=makeService({enrollments:[enrollment(),enrollment({_id:"enrollment-2",resourceId:"enrollment-2"})]});
 const result=await service.listMyCourseSpaces();assert.equal(result.items.length,1);
 const empty=await makeService({enrollments:[]}).service.listMyCourseSpaces();assert.deepEqual(empty,{items:[],limit:200});
});

test("rejects a missing active student membership and missing tenant-matched course records",async()=>{
 await assert.rejects(makeService({membershipDoc:null}).service.listMyCourseSpaces(),ForbiddenException);
 await assert.rejects(makeService({courses:[]}).service.listMyCourseSpaces(),ConflictException);
 await assert.rejects(makeService({courses:[course({tenantId:"tenant-b"})]}).service.listMyCourseSpaces(),ConflictException);
});

test("filters enrollment references outside the active tenant before course lookup",async()=>{
 const {service,calls}=makeService({enrollments:[enrollment(),enrollment({_id:"foreign-enrollment",resourceId:"foreign-enrollment",tenantId:"tenant-b",parentResourceId:"foreign-offering"})],offerings:[offering()]});
 const result=await service.listMyCourseSpaces();assert.equal(result.items.length,1);
 const query=calls.find(x=>x.collection==="offerings").filter;assert.deepEqual(query._id.$in,["offering-1"]);
});

test("denies course-space access when the explicit self-read permission is absent",async()=>{
 const {service}=makeService({coursePermission:false});
 await assert.rejects(service.listMyCourseSpaces(),ForbiddenException);
});
