import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { Filter } from "mongodb";
import { AuthorizationService } from "../authorization/authorization.service";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollection, TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { FeeSchedule, normalizeFeeSchedule, transitionFeeSchedule } from "./fee-schedule-policy";
import { CreateFeeScheduleInput, FeeScheduleDocument, FeeScheduleLifecycleInput } from "./fee-schedule.types";
interface ProgramResource extends TenantOwnedDocument { _id: string; resourceType: string; resourceId: string; displayName: string; status: string; }
interface CalendarTerm { code: string; startDate: Date; endDate: Date; status: string; }
interface AcademicCalendar extends TenantOwnedDocument { _id: string; status: string; terms: CalendarTerm[]; }

@Injectable()
export class FeeScheduleService {
  constructor(private readonly mongo: MongoService, private readonly tenant: TenantContextService,
    private readonly authorization: AuthorizationService, private readonly outbox: OutboxWriter,
    private readonly collections: TenantMongoCollectionFactory) {}
  private get schedules(): TenantMongoCollection<FeeScheduleDocument> { return this.collections.forCollection<FeeScheduleDocument>("finance_fee_schedules"); }
  private get programs(): TenantMongoCollection<ProgramResource> { return this.collections.forCollection<ProgramResource>("tenant_resource_registry"); }
  private get calendars(): TenantMongoCollection<AcademicCalendar> { return this.collections.forCollection<AcademicCalendar>("academic_calendars"); }
  private authorize(action: "read"|"create"|"publish"|"retire", scheduleId?: string): void {
    const context=this.tenant.require(), permission="finance.fee-schedule."+action;
    this.authorization.assertCurrentAllowed({type:"finance-fee-schedule",...(scheduleId?{id:scheduleId}:{}),tenantId:context.tenantId},permission,{requiredPermissions:[permission]});
  }
  private async validateReferences(programId:string,termId:string,effectiveFrom:string,effectiveTo:string|null,session:import("mongodb").ClientSession):Promise<void>{
    const program=await this.programs.findOne({resourceType:"academic_program",resourceId:programId,status:"active"},session);
    if(!program)throw new NotFoundException("An active academic programme in this institution is required.");
    const separator=termId.indexOf(":");
    if(separator<1||separator===termId.length-1)throw new BadRequestException("termId must reference a published calendar as calendarId:termCode.");
    const calendar=await this.calendars.findOne({_id:termId.slice(0,separator),status:"published"},session);
    const term=calendar?.terms.find(item=>item.code===termId.slice(separator+1));
    if(!calendar||!term||!["scheduled","active"].includes(term.status))throw new ConflictException("The selected academic term must exist in a published calendar and remain scheduled or active.");
    const start=effectiveFrom+"T00:00:00.000Z",end=(effectiveTo??effectiveFrom)+"T00:00:00.000Z";
    if(start<term.startDate.toISOString().slice(0,10)+"T00:00:00.000Z"||end>term.endDate.toISOString().slice(0,10)+"T00:00:00.000Z")throw new ConflictException("Fee schedule effective dates must fall within the selected academic term.");
  }
  async list(input:{programId?:string;status?:string;limit?:string}={}){
    this.authorize("read");const limit=input.limit===undefined?50:Number(input.limit);
    if(!Number.isInteger(limit)||limit<1||limit>100)throw new BadRequestException("limit must be from 1 to 100.");
    if(input.programId!==undefined&&!/^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/.test(input.programId))throw new BadRequestException("Invalid programme identifier.");
    if(input.status!==undefined&&input.status!=="all"&&!["draft","published","retired"].includes(input.status))throw new BadRequestException("Unsupported fee schedule status.");
    const filter:Filter<FeeScheduleDocument>={
      ...(input.programId!==undefined?{programId:input.programId}:{}),
      ...(input.status!==undefined&&input.status!=="all"?{status:input.status as FeeSchedule["status"]}:{})
    };
    return {items:await this.schedules.find(filter).sort({updatedAt:-1,_id:1}).limit(limit).toArray(),limit};
  }
  async create(input:CreateFeeScheduleInput):Promise<FeeScheduleDocument>{
    this.authorize("create");const context=this.tenant.require();
    if(!input||typeof input!=="object"||Array.isArray(input))throw new BadRequestException("A fee schedule payload is required.");
    const normalized=normalizeFeeSchedule({scheduleId:randomUUID(),tenantId:context.tenantId,programId:input.programId,termId:input.termId,currency:input.currency,effectiveFrom:input.effectiveFrom,effectiveTo:input.effectiveTo??null,createdBy:context.subjectId,version:1,lines:input.lines});
    return this.mongo.withTransaction(async session=>{
      await this.validateReferences(normalized.programId,normalized.termId,normalized.effectiveFrom,normalized.effectiveTo,session);
      const now=new Date(),record:FeeScheduleDocument={...normalized,_id:normalized.scheduleId,tenantId:context.tenantId,createdAt:now,updatedAt:now};
      try{await this.schedules.insertOne(record,session);}catch(error){if((error as {code?:number}).code===11000)throw new ConflictException("A fee schedule already exists for this programme and term.");throw error;}
      await this.outbox.append({eventType:"finance.fee-schedule.created",schemaVersion:1,aggregateType:"finance-fee-schedule",aggregateId:record.scheduleId,payload:{scheduleId:record.scheduleId,programId:record.programId,termId:record.termId,currency:record.currency,totalMinor:record.totalMinor}},session);
      return record;
    });
  }
  private async transition(scheduleId:string,action:"publish"|"retire",input:FeeScheduleLifecycleInput):Promise<FeeScheduleDocument>{
    this.authorize(action,scheduleId);
    if(!/^[A-Za-z0-9-]{36}$/.test(scheduleId)||!input||!Number.isSafeInteger(input.expectedVersion)||typeof input.expectedUpdatedAt!=="string"||!Number.isFinite(Date.parse(input.expectedUpdatedAt))||new Date(input.expectedUpdatedAt).toISOString()!==input.expectedUpdatedAt)throw new BadRequestException("A valid schedule identifier, expected version and canonical updatedAt are required.");
    const context=this.tenant.require();
    return this.mongo.withTransaction(async session=>{
      const current=await this.schedules.findOne({scheduleId},session);if(!current)throw new NotFoundException("Fee schedule was not found in this institution.");
      if(current.version!==input.expectedVersion||current.updatedAt.toISOString()!==input.expectedUpdatedAt)throw new ConflictException("Fee schedule changed. Reload the current version before retrying.");
      const policyCurrent:FeeSchedule={scheduleId:current.scheduleId,tenantId:current.tenantId,programId:current.programId,cohortId:current.cohortId,termId:current.termId,currency:current.currency,effectiveFrom:current.effectiveFrom,effectiveTo:current.effectiveTo,createdBy:current.createdBy,version:current.version,status:current.status,lines:current.lines,totalMinor:current.totalMinor,...(current.publishedBy?{publishedBy:current.publishedBy}:{}),...(current.publishedAt?{publishedAt:current.publishedAt}:{}),...(current.retiredBy?{retiredBy:current.retiredBy}:{}),...(current.retiredAt?{retiredAt:current.retiredAt}:{})};
      const next=transitionFeeSchedule(policyCurrent,{action,actorId:context.subjectId,expectedVersion:current.version,at:new Date().toISOString()});
      const updatedAt=new Date(Math.max(Date.now(),current.updatedAt.getTime()+1));
      const { tenantId: _tenantId, ...nextFields } = next;
      const result=await this.schedules.updateOne({scheduleId,version:current.version,updatedAt:current.updatedAt,status:current.status},{$set:{...nextFields,updatedAt}},session);
      if(result.modifiedCount!==1)throw new ConflictException("Fee schedule changed concurrently. Reload and retry.");
      await this.outbox.append({eventType:"finance.fee-schedule."+(action==="publish"?"published":"retired"),schemaVersion:1,aggregateType:"finance-fee-schedule",aggregateId:scheduleId,payload:{scheduleId,previousStatus:current.status,status:next.status,version:next.version}},session);
      return {...current,...next,updatedAt};
    });
  }
  publish(id:string,input:FeeScheduleLifecycleInput){return this.transition(id,"publish",input);}
  retire(id:string,input:FeeScheduleLifecycleInput){return this.transition(id,"retire",input);}
}
