import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { MongoService } from "../database/mongo.service";
import type { ClientSession } from "mongodb";
import { OutboxWriter } from "../events/outbox-writer";
import { AuthorizationService } from "../authorization/authorization.service";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import type { CreateLearningAssignmentInput, LearningAssignmentDocument, LearningCourseSpace, LearningSubmissionDocument, ReviewLearningSubmissionInput, SubmitLearningAssignmentInput } from "./learning.types";
import type { AcademicCourseDocument, AcademicCourseOfferingDocument } from "../academic/course-offering.types";

interface Resource extends TenantOwnedDocument { _id:string; resourceType:string; resourceId:string; status:string; parentResourceId?:string; studentResourceId?:string; }
interface IdentityLink extends TenantOwnedDocument { subjectId:string; studentResourceId:string; status:string; linkedAt:Date; linkedBy:string; }
interface Membership extends TenantOwnedDocument { subjectId:string; status:string; roles:string[]; }

const ID=/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
@Injectable()
export class LearningService {
  constructor(private readonly mongo:MongoService, private readonly tenant:TenantContextService,
    private readonly auth:AuthorizationService, private readonly outbox:OutboxWriter,
    private readonly collections:TenantMongoCollectionFactory) {}
  private get assignments(){return this.collections.forCollection<LearningAssignmentDocument>("learning_assignments");}
  private get submissions(){return this.collections.forCollection<LearningSubmissionDocument>("learning_submissions");}
  private get resources(){return this.collections.forCollection<Resource>("tenant_resource_registry");}
  private get links(){return this.collections.forCollection<IdentityLink>("tenant_student_identity_links");}
  private get memberships(){return this.collections.forCollection<Membership>("tenant_memberships");}
  private get academicCourses(){return this.collections.forCollection<AcademicCourseDocument>("academic_courses");}
  private get academicOfferings(){return this.collections.forCollection<AcademicCourseOfferingDocument>("academic_course_offerings");}
  private assertId(value:string,label:string){if(typeof value!=="string"||!ID.test(value))throw new BadRequestException(`A valid ${label} is required.`);}
  private authorize(type:string,id:string,permission:string){
    const c=this.tenant.require();
    this.auth.assertCurrentAllowed(
      {type,id,tenantId:c.tenantId},
      permission,
      {requiredPermissions:[permission]}
    );
  }
  private async student(session:ClientSession){
    const c=this.tenant.require();
    const m=await this.memberships.findOne({subjectId:c.subjectId,status:"active"},session);
    if(!m||m.tenantId!==c.tenantId||!Array.isArray(m.roles)||!m.roles.includes("student"))throw new ForbiddenException("An active student tenant membership is required.");
    const links=await this.links.find({subjectId:c.subjectId,status:"ACTIVE"},session).limit(2).toArray();
    if(links.length!==1||links[0].tenantId!==c.tenantId||links[0].subjectId!==c.subjectId||!ID.test(links[0].studentResourceId)||!(links[0].linkedAt instanceof Date)||!Number.isFinite(links[0].linkedAt.getTime())||!ID.test(links[0].linkedBy))throw new ForbiddenException("Exactly one valid active student identity link is required.");
    const student=await this.resources.findOne({resourceType:"student",resourceId:links[0].studentResourceId,status:"active"},session);
    if(!student)throw new NotFoundException("The linked active student record was not found.");
    return student;
  }
  async listMyAssignments(){
    const c=this.tenant.require();
    return this.mongo.withTransaction(async s=>{
      const student=await this.student(s);
      this.auth.assertCurrentAllowed(
        {type:"student",id:student.resourceId,tenantId:c.tenantId,attributes:{status:student.status}},
        "learning.assignment.self.read",
        {requiredPermissions:["learning.assignment.self.read"],conditions:[{path:"resource.attributes.status",operator:"equals",value:"active"}]}
      );
      const enrollments=await this.resources.find({resourceType:"enrollment",studentResourceId:student.resourceId,status:"active"},s).limit(200).toArray();
      const enrolledOfferingIds=[...new Set(enrollments.map(x=>x.parentResourceId).filter((x):x is string=>typeof x==="string"))];
      if(!enrolledOfferingIds.length)return {items:[],limit:200};
      // An active enrolment does not make an archived/cancelled offering current.
      // Resolve the authoritative tenant registry before exposing its assignments.
      const activeOfferings=await this.resources.find({
        resourceType:"course_offering",resourceId:{$in:enrolledOfferingIds},status:"active"
      },s).limit(200).toArray();
      const activeOfferingIds=activeOfferings
        .filter(x=>x.status==="active"&&enrolledOfferingIds.includes(x.resourceId))
        .map(x=>x.resourceId);
      if(!activeOfferingIds.length)return {items:[],limit:200};
      const items=await this.assignments.find({courseOfferingId:{$in:activeOfferingIds},status:{$in:["published","closed"]}},s).sort({createdAt:-1,_id:1}).limit(200).toArray();
      const own=await this.submissions.find({studentResourceId:student.resourceId,assignmentId:{$in:items.map(x=>x._id)}},s).limit(500).toArray();
      const byAssignment=new Map(own.map(x=>[x.assignmentId,this.submissionProjection(x)] as const));
      return {items:items.map(x=>({...this.assignmentProjection(x),submission:byAssignment.get(x._id)??null})),limit:200};
    });
  }
  async listMyCourseSpaces(){
    const c=this.tenant.require();
    return this.mongo.withTransaction(async s=>{
      const student=await this.student(s);
      this.auth.assertCurrentAllowed(
        {type:"student",id:student.resourceId,tenantId:c.tenantId,attributes:{status:student.status}},
        "learning.assignment.self.read",
        {requiredPermissions:["learning.assignment.self.read"],conditions:[{path:"resource.attributes.status",operator:"equals",value:"active"}]}
      );
      const enrollments=await this.resources.find({resourceType:"enrollment",studentResourceId:student.resourceId,status:"active"},s).limit(200).toArray();
      const enrolledOfferingIds=[...new Set(enrollments
        .filter(x=>x.tenantId===c.tenantId&&x.studentResourceId===student.resourceId&&x.status==="active"&&typeof x.parentResourceId==="string")
        .map(x=>x.parentResourceId as string))].sort();
      if(!enrolledOfferingIds.length)return {items:[],limit:200};
      const offerings=await this.academicOfferings.find({
        _id:{$in:enrolledOfferingIds},status:{$in:["active","closed","completed"]}
      },s).sort({academicTermId:1,code:1,_id:1}).limit(200).toArray();
      if(!offerings.length)return {items:[],limit:200};
      const courseIds=[...new Set(offerings.map(x=>x.courseId).filter(x=>typeof x==="string"&&x.length>0))].sort();
      if(courseIds.length!==new Set(offerings.map(x=>x.courseId)).size)throw new ConflictException("An enrolled course offering has an invalid course reference.");
      const courses=await this.academicCourses.find({_id:{$in:courseIds}},s).limit(200).toArray();
      const byCourse=new Map(courses.map(x=>[x._id,x] as const));
      const items:LearningCourseSpace[]=offerings.map(offering=>{
        if(offering.tenantId!==c.tenantId)throw new ConflictException("A course offering resolved outside the active tenant.");
        const course=byCourse.get(offering.courseId);
        if(!course||course.tenantId!==c.tenantId)throw new ConflictException("An enrolled course offering has no tenant-matched course record.");
        return {
          courseOfferingId:offering._id,courseId:course._id,courseCode:course.code,courseTitle:course.title,
          courseDescription:course.description??null,courseCredits:course.credits,courseStatus:course.status,
          offeringCode:offering.code,offeringTitle:offering.title,academicTermId:offering.academicTermId,
          organizationId:offering.organizationId,offeringStatus:offering.status as LearningCourseSpace["offeringStatus"]
        };
      });
      return {items,limit:200};
    });
  }
  async listAssignments(courseOfferingId:string){
    this.assertId(courseOfferingId,"course offering identifier");
    const context=this.tenant.require();
    const offering=await this.resources.findOne({resourceType:"course_offering",resourceId:courseOfferingId,status:"active"});
    if(!offering)throw new NotFoundException("An active course offering in this tenant is required.");
    this.auth.assertCurrentAllowed(
      {type:"course-offering",id:courseOfferingId,tenantId:context.tenantId,attributes:{status:offering.status}},
      "learning.assignment.read",
      {requiredPermissions:["learning.assignment.read"],conditions:[{path:"resource.attributes.status",operator:"equals",value:"active"}]}
    );
    const items=await this.assignments.find({courseOfferingId}).sort({createdAt:-1,_id:1}).limit(100).toArray();
    return {items:items.map(x=>this.assignmentProjection(x)),limit:100};
  }
  async createAssignment(input:CreateLearningAssignmentInput){
    if(!input||typeof input!=="object"||Object.keys(input).some(k=>!["courseOfferingId","title","instructions","dueAt"].includes(k))||
      typeof input.title!=="string"||input.title.trim().length<3||input.title.trim().length>160||
      typeof input.instructions!=="string"||input.instructions.trim().length<1||input.instructions.trim().length>10000||
      (input.dueAt!==undefined&&(typeof input.dueAt!=="string"||!Number.isFinite(Date.parse(input.dueAt)))))throw new BadRequestException("Provide a course offering, title, instructions and a valid optional due date.");
    this.assertId(input.courseOfferingId,"course offering identifier");const c=this.tenant.require();
    return this.mongo.withTransaction(async s=>{
      const offering=await this.resources.findOne({resourceType:"course_offering",resourceId:input.courseOfferingId,status:"active"},s);
      if(!offering)throw new NotFoundException("An active course offering in this tenant is required.");
      this.auth.assertCurrentAllowed(
        {type:"course-offering",id:offering.resourceId,tenantId:c.tenantId,attributes:{status:offering.status}},
        "learning.assignment.manage",
        {requiredPermissions:["learning.assignment.manage"],conditions:[{path:"resource.attributes.status",operator:"equals",value:"active"}]}
      );
      const now=new Date();const doc:LearningAssignmentDocument={_id:randomUUID(),tenantId:c.tenantId,courseOfferingId:input.courseOfferingId,title:input.title.trim(),instructions:input.instructions.trim(),...(input.dueAt?{dueAt:new Date(input.dueAt)}:{}),status:"draft",createdBy:c.subjectId,createdAt:now,updatedAt:now};
      await this.assignments.insertOne(doc,s);
      await this.outbox.append({eventType:"learning.assignment.created",schemaVersion:1,aggregateType:"learning-assignment",aggregateId:doc._id,payload:{courseOfferingId:doc.courseOfferingId,actorSubjectId:c.subjectId}},s);
      return this.assignmentProjection(doc);
    });
  }
  /** Create a draft assignment inside an existing approval transaction. The caller must
   * persist the approval execution state in the same MongoDB transaction. */
  async createAssignmentWithinTransaction(input:CreateLearningAssignmentInput,session:ClientSession){
    if(!input||typeof input!=="object"||Object.keys(input).some(k=>!["courseOfferingId","title","instructions","dueAt"].includes(k))||
      typeof input.title!=="string"||input.title.trim().length<3||input.title.trim().length>160||
      typeof input.instructions!=="string"||input.instructions.trim().length<1||input.instructions.trim().length>10000||
      (input.dueAt!==undefined&&(typeof input.dueAt!=="string"||!Number.isFinite(Date.parse(input.dueAt)))))throw new BadRequestException("Provide a course offering, title, instructions and a valid optional due date.");
    this.assertId(input.courseOfferingId,"course offering identifier");const c=this.tenant.require();
    const offering=await this.resources.findOne({resourceType:"course_offering",resourceId:input.courseOfferingId,status:"active"},session);
    if(!offering)throw new NotFoundException("An active course offering in this tenant is required.");
    this.auth.assertCurrentAllowed(
      {type:"course-offering",id:offering.resourceId,tenantId:c.tenantId,attributes:{status:offering.status}},
      "learning.assignment.manage",
      {requiredPermissions:["learning.assignment.manage"],conditions:[{path:"resource.attributes.status",operator:"equals",value:"active"}]}
    );
    const now=new Date();const doc:LearningAssignmentDocument={_id:randomUUID(),tenantId:c.tenantId,courseOfferingId:input.courseOfferingId,title:input.title.trim(),instructions:input.instructions.trim(),...(input.dueAt?{dueAt:new Date(input.dueAt)}:{}),status:"draft",createdBy:c.subjectId,createdAt:now,updatedAt:now};
    await this.assignments.insertOne(doc,session);
    await this.outbox.append({eventType:"learning.assignment.created",schemaVersion:1,aggregateType:"learning-assignment",aggregateId:doc._id,payload:{courseOfferingId:doc.courseOfferingId,actorSubjectId:c.subjectId}},session);
    return this.assignmentProjection(doc);
  }
  async publishAssignment(id:string){
    this.assertId(id,"assignment identifier");const c=this.tenant.require();
    const existing=await this.assignments.findOne({_id:id});
    if(!existing)throw new NotFoundException("Assignment not found.");
    this.authorize("learning-assignment",existing._id,"learning.assignment.manage");
    return this.mongo.withTransaction(async s=>{
      const current=await this.assignments.findOne({_id:id},s);if(!current)throw new NotFoundException("Assignment not found.");
      if(current.status!=="draft")throw new ConflictException("Only a draft assignment can be published.");
      const offering=await this.resources.findOne({resourceType:"course_offering",resourceId:current.courseOfferingId,status:"active"},s);
      if(!offering)throw new ConflictException("The assignment's course offering is no longer active.");
      const now=new Date(Math.max(Date.now(),current.updatedAt.getTime()+1));const result=await this.assignments.updateOne({_id:id,status:"draft",updatedAt:current.updatedAt},{$set:{status:"published",updatedAt:now}},s);
      if(result.modifiedCount!==1)throw new ConflictException("The assignment changed concurrently.");
      await this.outbox.append({eventType:"learning.assignment.published",schemaVersion:1,aggregateType:"learning-assignment",aggregateId:id,payload:{actorSubjectId:c.subjectId}},s);
      return this.assignmentProjection({...current,status:"published",updatedAt:now});
    });
  }
  async closeAssignment(id:string){
    this.assertId(id,"assignment identifier");
    const context=this.tenant.require();
    const existing=await this.assignments.findOne({_id:id});
    if(!existing)throw new NotFoundException("Assignment not found.");
    this.auth.assertCurrentAllowed(
      {type:"learning-assignment",id:existing._id,tenantId:context.tenantId},
      "learning.assignment.manage",
      {requiredPermissions:["learning.assignment.manage"]}
    );
    return this.mongo.withTransaction(async session=>{
      const current=await this.assignments.findOne({_id:id},session);
      if(!current)throw new NotFoundException("Assignment not found.");
      if(current.status!=="published")throw new ConflictException("Only a published assignment can be closed.");
      const now=new Date(Math.max(Date.now(),current.updatedAt.getTime()+1));
      const result=await this.assignments.updateOne(
        {_id:id,status:"published",updatedAt:current.updatedAt},
        {$set:{status:"closed",updatedAt:now}},
        session
      );
      if(result.modifiedCount!==1)throw new ConflictException("The assignment changed concurrently.");
      await this.outbox.append({
        eventType:"learning.assignment.closed",schemaVersion:1,aggregateType:"learning-assignment",
        aggregateId:id,payload:{courseOfferingId:current.courseOfferingId,actorSubjectId:context.subjectId}
      },session);
      return this.assignmentProjection({...current,status:"closed",updatedAt:now});
    });
  }
  async submit(id:string,input:SubmitLearningAssignmentInput){
    this.assertId(id,"assignment identifier");if(!input||typeof input!=="object"||Object.keys(input).some(k=>k!=="responseText")||typeof input.responseText!=="string"||input.responseText.trim().length<1||input.responseText.length>50000)throw new BadRequestException("A text response of 1–50,000 characters is required.");
    const c=this.tenant.require();this.authorize("learning-assignment",id,"learning.assignment.submit");
    return this.mongo.withTransaction(async s=>{
      const student=await this.student(s);const assignment=await this.assignments.findOne({_id:id,status:"published"},s);
      if(!assignment)throw new ConflictException("Only published assignments accept submissions.");
      const enrollment=await this.resources.findOne({resourceType:"enrollment",studentResourceId:student.resourceId,parentResourceId:assignment.courseOfferingId,status:"active"},s);
      if(!enrollment)throw new ForbiddenException("An active enrolment in this course offering is required.");
      if(assignment.dueAt&&Date.now()>assignment.dueAt.getTime())throw new ConflictException("The assignment submission deadline has passed.");
      const current=await this.submissions.findOne({assignmentId:id,studentResourceId:student.resourceId},s);const now=new Date(Math.max(Date.now(),(current?.updatedAt.getTime()??0)+1));
      let doc:LearningSubmissionDocument;
      if(current){
        if(current.studentSubjectId!==c.subjectId)throw new ConflictException("The existing submission belongs to a different authenticated student identity.");
        if(current.status==="reviewed")throw new ConflictException("A reviewed submission cannot be overwritten; contact the instructor for a return.");
        const updated=await this.submissions.updateOne({_id:current._id,updatedAt:current.updatedAt},{$set:{responseText:input.responseText.trim(),status:"submitted",updatedAt:now},$inc:{attempt:1}},s);
        if(updated.modifiedCount!==1)throw new ConflictException("The submission changed concurrently.");
        doc={...current,responseText:input.responseText.trim(),status:"submitted",attempt:current.attempt+1,updatedAt:now};
      }else{
        doc={_id:randomUUID(),tenantId:c.tenantId,assignmentId:id,courseOfferingId:assignment.courseOfferingId,studentResourceId:student.resourceId,studentSubjectId:c.subjectId,responseText:input.responseText.trim(),status:"submitted",attempt:1,createdAt:now,updatedAt:now};
        await this.submissions.insertOne(doc,s);
      }
      await this.outbox.append({eventType:"learning.assignment.submitted",schemaVersion:1,aggregateType:"learning-submission",aggregateId:doc._id,payload:{assignmentId:id,studentResourceId:student.resourceId,attempt:doc.attempt,actorSubjectId:c.subjectId}},s);
      return this.submissionProjection(doc);
    });
  }
  async listSubmissions(id:string){
    this.assertId(id,"assignment identifier");
    const assignment=await this.assignments.findOne({_id:id});if(!assignment)throw new NotFoundException("Assignment not found.");
    this.authorize("learning-assignment",assignment._id,"learning.submission.review");
    if(assignment.createdBy!==this.tenant.require().subjectId)throw new ForbiddenException("Only the assignment creator may review its submissions.");
    const items=await this.submissions.find({assignmentId:id}).sort({createdAt:1,_id:1}).limit(200).toArray();
    return {items:items.map(x=>this.submissionProjection(x)),limit:200};
  }
  async review(id:string,input:ReviewLearningSubmissionInput){
    this.assertId(id,"submission identifier");if(!input||typeof input!=="object"||Object.keys(input).some(k=>!["feedback","decision","expectedUpdatedAt"].includes(k))||typeof input.feedback!=="string"||input.feedback.trim().length<1||input.feedback.length>5000||!["reviewed","returned"].includes(input.decision)||typeof input.expectedUpdatedAt!=="string"||!Number.isFinite(Date.parse(input.expectedUpdatedAt))||new Date(input.expectedUpdatedAt).toISOString()!==input.expectedUpdatedAt)throw new BadRequestException("Valid feedback, decision and expectedUpdatedAt are required.");
    const c=this.tenant.require();this.authorize("learning-submission",id,"learning.submission.review");
    return this.mongo.withTransaction(async s=>{
      const current=await this.submissions.findOne({_id:id},s);if(!current)throw new NotFoundException("Submission not found.");
      const assignment=await this.assignments.findOne({_id:current.assignmentId},s);
      if(!assignment||assignment.createdBy!==c.subjectId)throw new ForbiddenException("Only the assignment creator may review this submission.");
      if(current.status==="reviewed")throw new ConflictException("A reviewed submission is immutable.");
      if(current.updatedAt.toISOString()!==input.expectedUpdatedAt)throw new ConflictException("The submission changed; reload before reviewing.");
      const now=new Date(Math.max(Date.now(),current.updatedAt.getTime()+1));const result=await this.submissions.updateOne({_id:id,updatedAt:current.updatedAt},{$set:{feedback:input.feedback.trim(),status:input.decision,reviewedBy:c.subjectId,reviewedAt:now,updatedAt:now}},s);
      if(result.modifiedCount!==1)throw new ConflictException("The submission changed concurrently.");
      await this.outbox.append({eventType:"learning.submission.reviewed",schemaVersion:1,aggregateType:"learning-submission",aggregateId:id,payload:{assignmentId:current.assignmentId,decision:input.decision,actorSubjectId:c.subjectId}},s);
      return this.submissionProjection({...current,feedback:input.feedback.trim(),status:input.decision,reviewedBy:c.subjectId,reviewedAt:now,updatedAt:now});
    });
  }
  private assignmentProjection(x:LearningAssignmentDocument){return {_id:x._id,courseOfferingId:x.courseOfferingId,title:x.title,instructions:x.instructions,dueAt:x.dueAt?.toISOString()??null,status:x.status,createdAt:x.createdAt.toISOString(),updatedAt:x.updatedAt.toISOString()};}
  private submissionProjection(x:LearningSubmissionDocument){return {_id:x._id,assignmentId:x.assignmentId,courseOfferingId:x.courseOfferingId,responseText:x.responseText,status:x.status,attempt:x.attempt,feedback:x.feedback??null,reviewedAt:x.reviewedAt?.toISOString()??null,createdAt:x.createdAt.toISOString(),updatedAt:x.updatedAt.toISOString()};}
}
