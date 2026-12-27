import { types as utilTypes } from "node:util";
import { BadRequestException, ConflictException } from "@nestjs/common";

const IDENTIFIER=/^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/;
const IDEMPOTENCY=/^[A-Za-z0-9][A-Za-z0-9._:-]{7,127}$/;
const CURRENCY=/^[A-Z]{3}$/;
const DAY_MS=86400000;

export type LibraryChargeType="overdue"|"lost_replacement"|"damage";
export interface LibraryChargeLine {readonly type:LibraryChargeType;readonly amountMinor:number;readonly description:string;}
export interface LibraryChargeAssessment {
  readonly tenantId:string;readonly chargeId:string;readonly loanId:string;readonly memberId:string;readonly itemCopyId:string;
  readonly policyId:string;readonly policyVersion:number;readonly currency:string;readonly assessedAt:string;
  readonly sourceLoanVersion:number;readonly overdueDays:number;readonly lines:readonly LibraryChargeLine[];
  readonly totalMinor:number;readonly idempotencyKey:string;readonly status:"assessed";
}
function fail(message:string):never{throw new BadRequestException(message);}
function strictRecord(value:unknown,allowed:readonly string[],required:readonly string[],field:string):Record<string,unknown>{
  if(typeof value!=="object"||value===null||Array.isArray(value)||utilTypes.isProxy(value))fail(field+" must be a plain object.");
  try{
    const prototype=Object.getPrototypeOf(value);if(prototype!==Object.prototype&&prototype!==null)fail(field+" must be a plain object.");
    const snapshot:Record<string,unknown>=Object.create(null) as Record<string,unknown>;
    const keys=Reflect.ownKeys(value);if(keys.some(key=>typeof key!=="string"||!allowed.includes(key)))fail(field+" contains unsupported fields.");
    for(const key of keys as string[]){const descriptor=Object.getOwnPropertyDescriptor(value,key);if(!descriptor||descriptor.enumerable!==true||!("value" in descriptor))fail(field+" cannot contain accessor or non-enumerable properties.");snapshot[key]=descriptor.value;}
    for(const key of required)if(!Object.prototype.hasOwnProperty.call(snapshot,key))fail(field+"."+key+" is required.");
    return snapshot;
  }catch(error){if(error instanceof BadRequestException)throw error;fail(field+" could not be safely inspected.");}
}
function identifier(value:unknown,field:string):string{if(typeof value!=="string"||!IDENTIFIER.test(value)||value.trim()!==value)fail(field+" must be a valid identifier.");return value;}
function timestamp(value:unknown,field:string):string{if(typeof value!=="string"||value.length>40)fail(field+" must be a canonical UTC ISO timestamp.");const d=new Date(value);if(!Number.isFinite(d.getTime())||d.toISOString()!==value)fail(field+" must be a canonical UTC ISO timestamp.");return value;}
function minor(value:unknown,field:string):number{if(typeof value!=="number"||!Number.isSafeInteger(value)||value<0)fail(field+" must be a non-negative safe integer in minor units.");return value;}
function integer(value:unknown,field:string,min=0,max=3650):number{if(typeof value!=="number"||!Number.isSafeInteger(value)||value<min||value>max)fail(field+" must be a safe integer between "+min+" and "+max+".");return value;}
function strictArray(value:unknown,field:string,maxLength=1000):unknown[]{
  if(!Array.isArray(value)||utilTypes.isProxy(value)||Object.getPrototypeOf(value)!==Array.prototype||value.length<1||value.length>maxLength)fail(field+" must be a bounded ordinary array.");
  try{
    const keys=Reflect.ownKeys(value);if(keys.length!==value.length+1||!keys.includes("length"))fail(field+" must be dense and contain no extra properties.");
    const result:unknown[]=[];
    for(let index=0;index<value.length;index++){const descriptor=Object.getOwnPropertyDescriptor(value,String(index));if(!descriptor||descriptor.enumerable!==true||!("value" in descriptor))fail(field+" cannot contain holes or accessor properties.");result.push(descriptor.value);}
    return result;
  }catch(error){if(error instanceof BadRequestException)throw error;fail(field+" could not be safely inspected.");}
}
function eventTime(loan:Record<string,unknown>,state:"returned"|"lost"):string{
  const events=strictArray(loan.events,"loan events");
  const type=state==="returned"?"returned":"marked_lost";
  const normalized=events.map(value=>strictRecord(value,["eventId","type","actorId","occurredAt","reason","version"],["eventId","type","actorId","occurredAt","version"],"loan event"));
  const matches=normalized.filter(value=>value.type===type);
  if(matches.length!==1)throw new ConflictException("Loan terminal event is missing or ambiguous.");
  const e=matches[0];
  if(e.version!==loan.version)throw new ConflictException("Loan terminal event does not match the current loan version.");
  identifier(e.eventId,"loan terminal event.eventId");identifier(e.actorId,"loan terminal event.actorId");
  return timestamp(e.occurredAt,"loan terminal event.occurredAt");
}

/**
 * Produces a deterministic, tenant-bound library charge assessment from authoritative loan,
 * policy and item-inspection evidence. It does not persist, invoice or post to FIN-002.
 */
export function assessLibraryCharges(input:unknown,trustedTenantId:unknown,loanEvidence:unknown,policyEvidence:unknown,itemConditionEvidence:unknown):LibraryChargeAssessment{
  const tenantId=identifier(trustedTenantId,"trustedTenantId");
  const source=strictRecord(input,["chargeId","loanId","assessedAt","idempotencyKey"],["chargeId","loanId","assessedAt","idempotencyKey"],"charge assessment");
  const chargeId=identifier(source.chargeId,"chargeId"),loanId=identifier(source.loanId,"loanId");
  const assessedAt=timestamp(source.assessedAt,"assessedAt");
  if(typeof source.idempotencyKey!=="string"||!IDEMPOTENCY.test(source.idempotencyKey))fail("A valid charge idempotency key is required.");

  const loan=strictRecord(loanEvidence,["tenantId","loanId","memberId","itemCopyId","policyId","idempotencyKey","checkedOutAt","dueAt","checkedOutBy","maxRenewals","renewalCount","state","version","events"],
    ["tenantId","loanId","memberId","itemCopyId","dueAt","state","version","events"],"loan evidence");
  if(loan.tenantId!==tenantId||loan.loanId!==loanId)fail("Loan evidence does not match the trusted tenant and requested loan.");
  const memberId=identifier(loan.memberId,"loan.memberId"),itemCopyId=identifier(loan.itemCopyId,"loan.itemCopyId");
  const dueAt=timestamp(loan.dueAt,"loan.dueAt");
  if(loan.state!=="active"&&loan.state!=="returned"&&loan.state!=="lost")fail("Loan state is unsupported.");
  if(typeof loan.version!=="number"||!Number.isSafeInteger(loan.version)||loan.version<1)fail("Loan version must be a positive safe integer.");
  const endAt=loan.state==="active"?assessedAt:eventTime(loan,loan.state);
  if(Date.parse(endAt)<Date.parse(dueAt)&&loan.state!=="active")fail("A terminal loan event cannot precede the due date.");
  if(Date.parse(assessedAt)<Date.parse(endAt))throw new ConflictException("Charge assessment predates the loan's terminal event.");

  const policy=strictRecord(policyEvidence,["tenantId","policyId","version","currency","overdueDailyMinor","overdueGraceDays","overdueMaxMinor","lostReplacementMinor","damageFeeMinor","effectiveFrom","effectiveTo"],
    ["tenantId","policyId","version","currency","overdueDailyMinor","overdueGraceDays","overdueMaxMinor","lostReplacementMinor","damageFeeMinor","effectiveFrom","effectiveTo"],"library charge policy");
  if(policy.tenantId!==tenantId)fail("Charge policy is outside the trusted tenant scope.");
  const policyId=identifier(policy.policyId,"policy.policyId"),policyVersion=integer(policy.version,"policy.version",1,1000000);
  if(typeof policy.currency!=="string"||!CURRENCY.test(policy.currency))fail("Policy currency must have a three-letter uppercase ISO 4217 shape.");
  const overdueDailyMinor=minor(policy.overdueDailyMinor,"policy.overdueDailyMinor");
  const overdueGraceDays=integer(policy.overdueGraceDays,"policy.overdueGraceDays",0,365);
  const overdueMaxMinor=minor(policy.overdueMaxMinor,"policy.overdueMaxMinor");
  const lostReplacementMinor=minor(policy.lostReplacementMinor,"policy.lostReplacementMinor");
  const damageFeeMinor=minor(policy.damageFeeMinor,"policy.damageFeeMinor");
  const effectiveFrom=timestamp(policy.effectiveFrom,"policy.effectiveFrom");
  const effectiveTo=policy.effectiveTo===null?null:timestamp(policy.effectiveTo,"policy.effectiveTo");
  if(effectiveTo!==null&&Date.parse(effectiveTo)<=Date.parse(effectiveFrom))fail("Policy effectiveTo must follow effectiveFrom.");
  if(Date.parse(assessedAt)<Date.parse(effectiveFrom)||(effectiveTo!==null&&Date.parse(assessedAt)>=Date.parse(effectiveTo)))fail("Charge policy is not effective at assessedAt.");

  let damaged=false;
  if(itemConditionEvidence!==null){
    const condition=strictRecord(itemConditionEvidence,["tenantId","itemCopyId","condition","inspectedAt","inspectedBy"],["tenantId","itemCopyId","condition","inspectedAt","inspectedBy"],"item condition evidence");
    if(condition.tenantId!==tenantId||condition.itemCopyId!==itemCopyId)fail("Item condition evidence does not match the trusted tenant/copy.");
    if(condition.condition!=="good"&&condition.condition!=="damaged")fail("Item condition must be good or damaged.");
    const inspectedAt=timestamp(condition.inspectedAt,"condition.inspectedAt");
    identifier(condition.inspectedBy,"condition.inspectedBy");
    if(loan.state!=="returned"||Date.parse(inspectedAt)<Date.parse(endAt)||Date.parse(inspectedAt)>Date.parse(assessedAt))fail("Damage inspection must follow return and precede the assessment.");
    damaged=condition.condition==="damaged";
  }

  const overdueEnd=Date.parse(endAt);
  const lateMs=Math.max(0,overdueEnd-Date.parse(dueAt));
  const overdueDays=Math.max(0,Math.ceil(lateMs/DAY_MS)-overdueGraceDays);
  const rawOverdue=overdueDays*overdueDailyMinor;
  if(!Number.isSafeInteger(rawOverdue))fail("Overdue charge exceeds the safe integer range.");
  const lines:LibraryChargeLine[]=[];
  const overdueAmount=Math.min(rawOverdue,overdueMaxMinor);
  if(overdueAmount>0)lines.push(Object.freeze({type:"overdue",amountMinor:overdueAmount,description:"Overdue library loan"}));
  if(loan.state==="lost"&&lostReplacementMinor>0)lines.push(Object.freeze({type:"lost_replacement",amountMinor:lostReplacementMinor,description:"Lost library item replacement"}));
  if(damaged&&damageFeeMinor>0)lines.push(Object.freeze({type:"damage",amountMinor:damageFeeMinor,description:"Damaged library item"}));
  const totalMinor=lines.reduce((sum,line)=>sum+line.amountMinor,0);
  if(!Number.isSafeInteger(totalMinor))fail("Total library charge exceeds the safe integer range.");
  return Object.freeze({tenantId,chargeId,loanId,memberId,itemCopyId,policyId,policyVersion,currency:policy.currency,assessedAt,sourceLoanVersion:loan.version,overdueDays,lines:Object.freeze(lines),totalMinor,idempotencyKey:source.idempotencyKey,status:"assessed"});
}
