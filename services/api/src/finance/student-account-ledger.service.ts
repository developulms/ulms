import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { Filter } from "mongodb";
import { AuthorizationService } from "../authorization/authorization.service";
import { MongoService } from "../database/mongo.service";
import { OutboxWriter } from "../events/outbox-writer";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollection, TenantOwnedDocument } from "../tenancy/tenant-mongo-collection";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { appendStudentLedgerEntry, StudentLedger, StudentLedgerEntry } from "./student-account-ledger-policy";

export interface StudentLedgerDocument extends TenantOwnedDocument, Omit<StudentLedger, "tenantId"> {
  _id:string; accountId:string; revision:number; createdAt:Date; updatedAt:Date;
}
export interface AppendStudentLedgerInput {
  currency:string; direction:"debit"|"credit"; amountMinor:number;
  sourceType:"fee_charge"|"payment"|"scholarship"|"waiver"|"adjustment"|"refund"|"reversal";
  sourceId:string; idempotencyKey:string; effectiveAt:string; reason:string; reversesEntryId?:string;
}

@Injectable()
export class StudentAccountLedgerService {
  constructor(private readonly mongo:MongoService,private readonly tenant:TenantContextService,
    private readonly authorization:AuthorizationService,private readonly outbox:OutboxWriter,
    private readonly collections:TenantMongoCollectionFactory){}
  private get ledgers():TenantMongoCollection<StudentLedgerDocument>{return this.collections.forCollection<StudentLedgerDocument>("finance_student_ledgers");}
  private authorize(action:"read"|"append",accountId?:string):void{
    const context=this.tenant.require(),permission="finance.student-ledger."+action;
    this.authorization.assertCurrentAllowed({type:"finance-student-ledger",...(accountId?{id:accountId}:{}),tenantId:context.tenantId},permission,{requiredPermissions:[permission]});
  }
  async list(input:{limit?:string}={}){
    this.authorize("read");const limit=input.limit===undefined?50:Number(input.limit);
    if(!Number.isInteger(limit)||limit<1||limit>100)throw new BadRequestException("limit must be from 1 to 100.");
    const rows=await this.ledgers.find({}).sort({updatedAt:-1,accountId:1}).limit(limit).toArray();
    return {items:rows,limit};
  }
  async get(accountId:string){
    this.authorize("read",accountId);
    const row=await this.ledgers.findOne({accountId});
    if(!row)throw new NotFoundException("Student account ledger was not found in this institution.");
    return row;
  }
  async append(accountId:string,input:AppendStudentLedgerInput):Promise<StudentLedgerDocument>{
    this.authorize("append",accountId);const context=this.tenant.require();
    if(!/^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/.test(accountId))throw new BadRequestException("Invalid student account identifier.");
    if(!input||typeof input!=="object"||Array.isArray(input))throw new BadRequestException("A ledger entry payload is required.");
    const allowed=["currency","direction","amountMinor","sourceType","sourceId","idempotencyKey","effectiveAt","reason","reversesEntryId"];
    if(Object.keys(input).some(key=>!allowed.includes(key))||allowed.some(key=>key!=="reversesEntryId"&&!Object.prototype.hasOwnProperty.call(input,key)))throw new BadRequestException("Ledger entry contains unsupported or missing fields.");
    return this.mongo.withTransaction(async session=>{
      const current=await this.ledgers.findOne({accountId},session);
      const now=new Date(),recordedAt=now.toISOString();
      const entry:StudentLedgerEntry={
        entryId:randomUUID(),tenantId:context.tenantId,accountId,currency:input.currency,
        direction:input.direction,amountMinor:input.amountMinor,sourceType:input.sourceType,sourceId:input.sourceId,
        idempotencyKey:input.idempotencyKey,effectiveAt:input.effectiveAt,recordedAt,actorId:context.subjectId,
        reason:input.reason,...(input.reversesEntryId?{reversesEntryId:input.reversesEntryId}:{})
      };
      const prior=current?{tenantId:current.tenantId,accountId:current.accountId,currency:current.currency,entries:current.entries,balanceMinor:current.balanceMinor}:null;
      // Capture the revision before persistence; repository adapters and test doubles may mutate the loaded object during updateOne.
      const nextRevision=(current?.revision??0)+1;
      const next=appendStudentLedgerEntry(prior,entry);
      if(next.entries.length>500)throw new ConflictException("This ledger has reached its current 500-entry document limit; archival and ledger partitioning are required before further posting.");
      if(!current){
        const created:StudentLedgerDocument={...next,_id:accountId,revision:1,createdAt:now,updatedAt:now};
        try{await this.ledgers.insertOne(created,session);}catch(error){if((error as {code?:number}).code===11000)throw new ConflictException("The ledger account or idempotency key was concurrently created; reload before retrying.");throw error;}
      }else{
        const result=await this.ledgers.updateOne({accountId,revision:current.revision},{$set:{entries:next.entries,balanceMinor:next.balanceMinor,revision:nextRevision,updatedAt:now}},session);
        if(result.modifiedCount!==1)throw new ConflictException("The student ledger changed concurrently; reload before retrying.");
      }
      await this.outbox.append({eventType:"finance.student-ledger.entry-posted",schemaVersion:1,aggregateType:"finance-student-ledger",aggregateId:accountId,payload:{accountId,entryId:entry.entryId,sourceType:entry.sourceType,direction:entry.direction,amountMinor:entry.amountMinor,currency:entry.currency,balanceMinor:next.balanceMinor,revision:nextRevision}},session);
      return {...next,_id:accountId,revision:nextRevision,createdAt:current?.createdAt??now,updatedAt:now};
    });
  }
}
