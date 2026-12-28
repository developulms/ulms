import { BadRequestException, ConflictException } from "@nestjs/common";
import { types as utilTypes } from "node:util";

const IDENTIFIER=/^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/;
const IDEMPOTENCY=/^[A-Za-z0-9][A-Za-z0-9._:-]{7,127}$/;
export type LibraryLoanState="active"|"returned"|"lost";
export type LibraryLoanEventType="checked_out"|"renewed"|"returned"|"marked_lost";
export interface LibraryLoanEvent { readonly eventId:string; readonly type:LibraryLoanEventType; readonly actorId:string; readonly occurredAt:string; readonly reason:string; readonly version:number; }
export interface LibraryLoan {
  readonly tenantId:string; readonly loanId:string; readonly memberId:string; readonly itemCopyId:string;
  readonly policyId:string; readonly idempotencyKey:string; readonly checkedOutAt:string; readonly dueAt:string;
  readonly checkedOutBy:string; readonly maxRenewals:number; readonly renewalCount:number;
  readonly state:LibraryLoanState; readonly version:number; readonly events:readonly LibraryLoanEvent[];
}
function fail(message:string):never{throw new BadRequestException(message);}
function strictRecord(value:unknown,allowed:readonly string[],required:readonly string[],field:string):Record<string,unknown>{
  if(utilTypes.isProxy(value)||typeof value!=="object"||value===null)fail(field+" must be a plain object.");
  try{
    if(Array.isArray(value))fail(field+" must be a plain object.");
    const prototype=Object.getPrototypeOf(value);
    if(prototype!==Object.prototype&&prototype!==null)fail(field+" must be a plain object.");
    const snapshot:Record<string,unknown>=Object.create(null) as Record<string,unknown>;
    for(const key of Reflect.ownKeys(value)){
      if(typeof key!=="string"||!allowed.includes(key))fail(field+" contains unsupported fields.");
      const descriptor=Object.getOwnPropertyDescriptor(value,key);
      if(!descriptor||!("value" in descriptor)||descriptor.enumerable!==true)fail(field+" cannot contain accessor or non-enumerable properties.");
      snapshot[key]=descriptor.value;
    }
    for(const key of required)if(!Object.prototype.hasOwnProperty.call(snapshot,key))fail(field+"."+key+" is required.");
    return snapshot;
  }catch(error){
    if(error instanceof BadRequestException)throw error;
    throw new BadRequestException(field+" must be a safely readable plain object.");
  }
}
function identifier(value:unknown,field:string):string{if(typeof value!=="string"||!IDENTIFIER.test(value)||value.trim()!==value)fail(field+" must be a valid identifier.");return value;}
function timestamp(value:unknown,field:string):string{if(typeof value!=="string"||value.length>40)fail(field+" must be a canonical UTC ISO timestamp.");const d=new Date(value);if(!Number.isFinite(d.getTime())||d.toISOString()!==value)fail(field+" must be a canonical UTC ISO timestamp.");return value;}
function policyValues(policy:unknown,tenantId:string):{policyId:string;maxLoanDays:number;maxRenewals:number}{
  const p=strictRecord(policy,["tenantId","policyId","maxLoanDays","maxRenewals"],["tenantId","policyId","maxLoanDays","maxRenewals"],"loan policy");
  if(p.tenantId!==tenantId)fail("Loan policy is outside the trusted tenant scope.");
  if(typeof p.maxLoanDays!=="number"||!Number.isSafeInteger(p.maxLoanDays)||p.maxLoanDays<1||p.maxLoanDays>365)fail("maxLoanDays must be between 1 and 365.");
  if(typeof p.maxRenewals!=="number"||!Number.isSafeInteger(p.maxRenewals)||p.maxRenewals<0||p.maxRenewals>10)fail("maxRenewals must be between 0 and 10.");
  return {policyId:identifier(p.policyId,"policyId"),maxLoanDays:p.maxLoanDays,maxRenewals:p.maxRenewals};
}
function assertEligibility(value:unknown,tenantId:string,memberId:string,field="member eligibility"):void{
  const e=strictRecord(value,["tenantId","memberId","eligible","reason"],["tenantId","memberId","eligible"],field);
  if(e.tenantId!==tenantId||e.memberId!==memberId)fail(field+" does not match the trusted tenant/member.");
  if(e.eligible!==true)fail(typeof e.reason==="string"&&e.reason.length?e.reason:"Member is not eligible to borrow.");
}
function assertCurrentTenant(current:LibraryLoan,tenantId:string):void{if(utilTypes.isProxy(current))fail("Loan must be a non-proxy trusted record.");if(current.tenantId!==tenantId)fail("Loan is outside the trusted tenant scope.");}
function assertVersion(current:LibraryLoan,expected:unknown):void{if(typeof expected!=="number"||!Number.isSafeInteger(expected)||expected<1)fail("expectedVersion must be a positive safe integer.");if(expected!==current.version)throw new ConflictException("Loan version is stale.");}
function event(eventId:string,type:LibraryLoanEventType,actorId:string,occurredAt:string,reason:string,version:number):LibraryLoanEvent{return Object.freeze({eventId,type,actorId,occurredAt,reason,version});}

/** Creates an active loan only from trusted membership eligibility, copy availability and tenant loan policy. */
export function checkoutLibraryLoan(input:unknown,trustedTenantId:unknown,eligibility:unknown,availability:unknown,policy:unknown):LibraryLoan{
  const tenantId=identifier(trustedTenantId,"trustedTenantId");
  const source=strictRecord(input,["loanId","memberId","itemCopyId","checkedOutAt","dueAt","checkedOutBy","idempotencyKey","reason"],["loanId","memberId","itemCopyId","checkedOutAt","dueAt","checkedOutBy","idempotencyKey","reason"],"checkout");
  const memberId=identifier(source.memberId,"memberId"),itemCopyId=identifier(source.itemCopyId,"itemCopyId");
  assertEligibility(eligibility,tenantId,memberId);
  const a=strictRecord(availability,["tenantId","itemCopyId","available"],["tenantId","itemCopyId","available"],"item availability");
  if(a.tenantId!==tenantId||a.itemCopyId!==itemCopyId)fail("Item availability does not match the trusted tenant/copy.");
  if(a.available!==true)fail("Library copy is not available for checkout.");
  const p=policyValues(policy,tenantId),checkedOutAt=timestamp(source.checkedOutAt,"checkedOutAt"),dueAt=timestamp(source.dueAt,"dueAt");
  if(dueAt<=checkedOutAt||Date.parse(dueAt)-Date.parse(checkedOutAt)>p.maxLoanDays*86400000)fail("dueAt must follow checkout and remain within maxLoanDays.");
  if(typeof source.idempotencyKey!=="string"||!IDEMPOTENCY.test(source.idempotencyKey))fail("A valid checkout idempotency key is required.");
  const reason=typeof source.reason==="string"&&source.reason.trim()===source.reason&&source.reason.length>0&&source.reason.length<=500?source.reason:fail("Checkout reason is required and limited to 500 characters.");
  const loanId=identifier(source.loanId,"loanId"),checkedOutBy=identifier(source.checkedOutBy,"checkedOutBy");
  const first=event(loanId+":1","checked_out",checkedOutBy,checkedOutAt,reason,1);
  return Object.freeze({tenantId,loanId,memberId,itemCopyId,policyId:p.policyId,idempotencyKey:source.idempotencyKey,checkedOutAt,dueAt,checkedOutBy,maxRenewals:p.maxRenewals,renewalCount:0,state:"active",version:1,events:Object.freeze([first])}) as LibraryLoan;
}

/** Renewals require current eligibility, no pending hold and a fresh optimistic version. */
export function renewLibraryLoan(current:LibraryLoan,trustedTenantId:unknown,input:unknown,eligibility:unknown,hold:unknown,policy:unknown):LibraryLoan{
  const tenantId=identifier(trustedTenantId,"trustedTenantId");assertCurrentTenant(current,tenantId);
  const source=strictRecord(input,["expectedVersion","renewedAt","newDueAt","renewedBy","reason"],["expectedVersion","renewedAt","newDueAt","renewedBy","reason"],"renewal");
  assertVersion(current,source.expectedVersion);
  if(current.state!=="active")throw new ConflictException("Only active loans can be renewed.");
  const p=policyValues(policy,tenantId);if(p.policyId!==current.policyId)fail("Loan policy version cannot change during a loan.");
  assertEligibility(eligibility,tenantId,current.memberId);
  const h=strictRecord(hold,["tenantId","itemCopyId","hasPendingHold"],["tenantId","itemCopyId","hasPendingHold"],"hold status");
  if(h.tenantId!==tenantId||h.itemCopyId!==current.itemCopyId)fail("Hold status does not match the trusted tenant/copy.");
  if(h.hasPendingHold!==false)fail("A loan cannot be renewed while another member has a pending hold.");
  if(current.renewalCount>=current.maxRenewals)throw new ConflictException("Maximum loan renewals have been reached.");
  const renewedAt=timestamp(source.renewedAt,"renewedAt"),newDueAt=timestamp(source.newDueAt,"newDueAt");
  if(renewedAt>current.dueAt)throw new ConflictException("Overdue loans cannot be renewed.");
  if(newDueAt<=current.dueAt||Date.parse(newDueAt)-Date.parse(renewedAt)>p.maxLoanDays*86400000)fail("newDueAt must extend the due date and remain within maxLoanDays.");
  const renewedBy=identifier(source.renewedBy,"renewedBy"),reason=typeof source.reason==="string"&&source.reason.trim()===source.reason&&source.reason.length>0&&source.reason.length<=500?source.reason:fail("Renewal reason is required.");
  const version=current.version+1;
  return Object.freeze({...current,dueAt:newDueAt,renewalCount:current.renewalCount+1,version,events:Object.freeze([...current.events,event(current.loanId+":"+version,"renewed",renewedBy,renewedAt,reason,version)])}) as LibraryLoan;
}

/** Return is an attributable terminal state transition; any fine/fee calculation is a separate workflow. */
export function returnLibraryLoan(current:LibraryLoan,trustedTenantId:unknown,input:unknown):LibraryLoan{
  const tenantId=identifier(trustedTenantId,"trustedTenantId");assertCurrentTenant(current,tenantId);
  const source=strictRecord(input,["expectedVersion","returnedAt","returnedBy","reason"],["expectedVersion","returnedAt","returnedBy","reason"],"return");
  assertVersion(current,source.expectedVersion);
  if(current.state!=="active")throw new ConflictException("Only active loans can be returned.");
  const returnedAt=timestamp(source.returnedAt,"returnedAt");
  if(returnedAt<current.checkedOutAt)fail("returnedAt cannot precede checkout.");
  const returnedBy=identifier(source.returnedBy,"returnedBy"),reason=typeof source.reason==="string"&&source.reason.trim()===source.reason&&source.reason.length>0&&source.reason.length<=500?source.reason:fail("Return reason is required.");
  const version=current.version+1;
  return Object.freeze({...current,state:"returned",version,events:Object.freeze([...current.events,event(current.loanId+":"+version,"returned",returnedBy,returnedAt,reason,version)])}) as LibraryLoan;
}

/** Marks an active loan lost without creating a fine; financial assessment belongs to the governed fines/ledger workflow. */
export function markLibraryLoanLost(current:LibraryLoan,trustedTenantId:unknown,input:unknown):LibraryLoan{
  const tenantId=identifier(trustedTenantId,"trustedTenantId");assertCurrentTenant(current,tenantId);
  const source=strictRecord(input,["expectedVersion","lostAt","reportedBy","reason"],["expectedVersion","lostAt","reportedBy","reason"],"lost loan");
  assertVersion(current,source.expectedVersion);
  if(current.state!=="active")throw new ConflictException("Only active loans can be marked lost.");
  const lostAt=timestamp(source.lostAt,"lostAt"),reportedBy=identifier(source.reportedBy,"reportedBy");
  const reason=typeof source.reason==="string"&&source.reason.trim()===source.reason&&source.reason.length>0&&source.reason.length<=500?source.reason:fail("Loss reason is required.");
  if(lostAt<current.checkedOutAt)fail("lostAt cannot precede checkout.");
  const version=current.version+1;
  return Object.freeze({...current,state:"lost",version,events:Object.freeze([...current.events,event(current.loanId+":"+version,"marked_lost",reportedBy,lostAt,reason,version)])}) as LibraryLoan;
}
