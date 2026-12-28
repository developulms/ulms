import { BadRequestException, ConflictException } from "@nestjs/common";
import { types as utilTypes } from "node:util";

const IDENTIFIER=/^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/;
const IDEMPOTENCY=/^[A-Za-z0-9][A-Za-z0-9._:-]{7,127}$/;
export type LibraryHoldStatus="queued"|"ready"|"fulfilled"|"cancelled"|"expired";
export type LibraryHoldEventType="placed"|"assigned"|"fulfilled"|"cancelled"|"expired";
export interface LibraryHoldEvent { readonly eventId:string; readonly type:LibraryHoldEventType; readonly actorId:string; readonly occurredAt:string; readonly reason:string; readonly version:number; }
export interface LibraryHold {
  readonly tenantId:string; readonly holdId:string; readonly memberId:string; readonly itemId:string;
  readonly policyId:string; readonly idempotencyKey:string; readonly placedAt:string; readonly expiresAt:string;
  readonly queuePosition:number; readonly status:LibraryHoldStatus; readonly version:number;
  readonly assignedCopyId?:string; readonly readyAt?:string; readonly pickupDeadline?:string;
  readonly fulfilledAt?:string; readonly loanId?:string; readonly cancelledAt?:string; readonly expiredAt?:string;
  readonly events:readonly LibraryHoldEvent[];
}
function fail(message:string):never{throw new BadRequestException(message);}
function strictRecord(value:unknown,allowed:readonly string[],required:readonly string[],field:string):Record<string,unknown>{
  if(utilTypes.isProxy(value)||typeof value!=="object"||value===null||Array.isArray(value))fail(field+" must be a plain object.");
  try{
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
function snapshotQueue(queue:readonly LibraryHold[],tenantId:string):readonly Pick<LibraryHold,"tenantId"|"holdId"|"memberId"|"itemId"|"idempotencyKey"|"placedAt"|"expiresAt"|"status">[]{
  const allowed=["tenantId","holdId","memberId","itemId","policyId","idempotencyKey","placedAt","expiresAt","queuePosition","status","version","assignedCopyId","readyAt","pickupDeadline","fulfilledAt","loanId","cancelledAt","expiredAt","events"] as const;
  try{
    if(utilTypes.isProxy(queue)||!Array.isArray(queue))fail("Trusted item queue must be a non-proxy array.");
    const lengthDescriptor=Object.getOwnPropertyDescriptor(queue,"length");
    if(!lengthDescriptor||!("value" in lengthDescriptor)||!Number.isSafeInteger(lengthDescriptor.value)||lengthDescriptor.value<0||lengthDescriptor.value>5000)fail("Trusted item queue is invalid or exceeds its bound.");
    const result=[];
    for(let index=0;index<lengthDescriptor.value;index++){
      const entry=Object.getOwnPropertyDescriptor(queue,String(index));
      if(!entry||!("value" in entry)||entry.enumerable!==true)fail("Trusted item queue must be a dense array of data entries.");
      const h=strictRecord(entry.value,allowed,["tenantId","holdId","memberId","itemId","placedAt","expiresAt","status"],"trusted item queue["+index+"]");
      if(h.tenantId!==tenantId)fail("Trusted item queue must not contain records from another tenant.");
      if(!["queued","ready","fulfilled","cancelled","expired"].includes(String(h.status)))fail("Trusted item queue contains an invalid status.");
      result.push(Object.freeze({
        tenantId:identifier(h.tenantId,"queue tenantId"),
        holdId:identifier(h.holdId,"queue holdId"),
        memberId:identifier(h.memberId,"queue memberId"),
        idempotencyKey:typeof h.idempotencyKey==="string"&&IDEMPOTENCY.test(h.idempotencyKey)?h.idempotencyKey:fail("queue idempotencyKey is invalid."),
        itemId:identifier(h.itemId,"queue itemId"),
        placedAt:timestamp(h.placedAt,"queue placedAt"),
        expiresAt:timestamp(h.expiresAt,"queue expiresAt"),
        status:h.status as LibraryHoldStatus
      }));
    }
    return Object.freeze(result);
  }catch(error){
    if(error instanceof BadRequestException)throw error;
    throw new BadRequestException("Trusted item queue must be safely readable.");
  }
}
function identifier(value:unknown,field:string):string{if(typeof value!=="string"||!IDENTIFIER.test(value)||value.trim()!==value)fail(field+" must be a valid identifier.");return value;}
function timestamp(value:unknown,field:string):string{if(typeof value!=="string"||value.length>40)fail(field+" must be a canonical UTC ISO timestamp.");const d=new Date(value);if(!Number.isFinite(d.getTime())||d.toISOString()!==value)fail(field+" must be a canonical UTC ISO timestamp.");return value;}
function positiveInteger(value:unknown,field:string,min=1,max=Number.MAX_SAFE_INTEGER):number{if(typeof value!=="number"||!Number.isSafeInteger(value)||value<min||value>max)fail(field+" must be a safe integer between "+min+" and "+max+".");return value;}
function reason(value:unknown,field:string):string{if(typeof value!=="string"||value.trim()!==value||value.length<1||value.length>500)fail(field+" must be non-empty trimmed text of at most 500 characters.");return value;}
function policyValues(policy:unknown,tenantId:string):{policyId:string;maxActiveHoldsPerMember:number;holdExpiryDays:number;pickupWindowDays:number}{
  const p=strictRecord(policy,["tenantId","policyId","maxActiveHoldsPerMember","holdExpiryDays","pickupWindowDays","itemId","holdable"],["tenantId","policyId","maxActiveHoldsPerMember","holdExpiryDays","pickupWindowDays"],"hold policy");
  if(p.tenantId!==tenantId)fail("Hold policy is outside the trusted tenant scope.");
  return {policyId:identifier(p.policyId,"policyId"),maxActiveHoldsPerMember:positiveInteger(p.maxActiveHoldsPerMember,"maxActiveHoldsPerMember",1,20),holdExpiryDays:positiveInteger(p.holdExpiryDays,"holdExpiryDays",1,365),pickupWindowDays:positiveInteger(p.pickupWindowDays,"pickupWindowDays",1,30)};
}
function assertEligibility(value:unknown,tenantId:string,memberId:string):void{
  const e=strictRecord(value,["tenantId","memberId","eligible","reason"],["tenantId","memberId","eligible"],"member eligibility");
  if(e.tenantId!==tenantId||e.memberId!==memberId)fail("Member eligibility does not match the trusted tenant/member.");
  if(e.eligible!==true)fail(typeof e.reason==="string"&&e.reason.length?e.reason:"Member is not eligible to place holds.");
}
function assertTenant(current:LibraryHold,tenantId:string):void{if(utilTypes.isProxy(current))fail("Hold must be a non-proxy trusted record.");if(current.tenantId!==tenantId)fail("Hold is outside the trusted tenant scope.");}
function assertVersion(current:LibraryHold,expected:unknown):void{if(typeof expected!=="number"||!Number.isSafeInteger(expected)||expected<1)fail("expectedVersion must be a positive safe integer.");if(expected!==current.version)throw new ConflictException("Hold version is stale.");}
function event(id:string,type:LibraryHoldEventType,actor:string,at:string,why:string,version:number):LibraryHoldEvent{return Object.freeze({eventId:id,type,actorId:actor,occurredAt:at,reason:why,version});}
function plusDays(at:string,days:number):string{return new Date(Date.parse(at)+days*86400000).toISOString();}

/** Creates a FIFO hold request from trusted membership, item and policy evidence. Durable queue sequencing belongs to the transactional service. */
export function createLibraryHold(input:unknown,trustedTenantId:unknown,trustedActorId:unknown,eligibility:unknown,itemPolicy:unknown,existingHolds:readonly unknown[]):LibraryHold{
  const tenantId=identifier(trustedTenantId,"trustedTenantId"),actorId=identifier(trustedActorId,"trustedActorId");
  const source=strictRecord(input,["holdId","memberId","itemId","placedAt","idempotencyKey","reason"],["holdId","memberId","itemId","placedAt","idempotencyKey","reason"],"hold request");
  const holdId=identifier(source.holdId,"holdId"),memberId=identifier(source.memberId,"memberId"),itemId=identifier(source.itemId,"itemId");
  assertEligibility(eligibility,tenantId,memberId);
  const p=policyValues(itemPolicy,tenantId);
  const item=strictRecord(itemPolicy,["tenantId","policyId","maxActiveHoldsPerMember","holdExpiryDays","pickupWindowDays","itemId","holdable"],["tenantId","policyId","maxActiveHoldsPerMember","holdExpiryDays","pickupWindowDays","itemId","holdable"],"item hold policy");
  if(item.itemId!==itemId||item.holdable!==true)fail("Item is not eligible for reservation in this tenant.");
  if(typeof source.idempotencyKey!=="string"||!IDEMPOTENCY.test(source.idempotencyKey))fail("A valid hold idempotency key is required.");
  const placedAt=timestamp(source.placedAt,"placedAt"),why=reason(source.reason,"reason");
  if(!Array.isArray(existingHolds)||existingHolds.length>5000)fail("Existing hold set is invalid or exceeds its bound.");
  let memberActive=0,queuePosition=1;
  const ids=new Set<string>(),keys=new Set<string>();
  for(const value of existingHolds){
    const h=strictRecord(value,["tenantId","holdId","memberId","itemId","idempotencyKey","placedAt","expiresAt","status"],["tenantId","holdId","memberId","itemId","idempotencyKey","placedAt","expiresAt","status"],"existing hold");
    if(h.tenantId!==tenantId)fail("Existing hold query must be tenant-scoped.");
    const id=identifier(h.holdId,"existing holdId"),key=typeof h.idempotencyKey==="string"&&IDEMPOTENCY.test(h.idempotencyKey)?h.idempotencyKey:fail("existing idempotencyKey is invalid.");identifier(h.memberId,"existing memberId");identifier(h.itemId,"existing itemId");timestamp(h.placedAt,"existing placedAt");const priorExpiresAt=timestamp(h.expiresAt,"existing expiresAt");
    if(ids.has(id)||keys.has(key))fail("Existing holds contain duplicate identifiers or idempotency keys.");
    ids.add(id);keys.add(key);
    if(id===holdId||key===source.idempotencyKey)fail("Duplicate hold ID or idempotency key.");
    if(!["queued","ready","fulfilled","cancelled","expired"].includes(String(h.status)))fail("Existing hold status is invalid.");
    if(h.status==="queued"||h.status==="ready"){
      if(h.memberId===memberId&&h.itemId===itemId)throw new ConflictException("Member already has an active hold for this item.");
      if(h.memberId===memberId)memberActive++;
      if(h.itemId===itemId&&h.status==="queued"&&priorExpiresAt>placedAt)queuePosition++;
    }
  }
  if(memberActive>=p.maxActiveHoldsPerMember)throw new ConflictException("Member has reached the active hold limit.");
  const expiresAt=plusDays(placedAt,p.holdExpiryDays);
  const first=event(holdId+":1","placed",actorId,placedAt,why,1);
  return Object.freeze({tenantId,holdId,memberId,itemId,policyId:p.policyId,idempotencyKey:source.idempotencyKey,placedAt,expiresAt,queuePosition,status:"queued",version:1,events:Object.freeze([first])});
}

/** Assigns an available copy only to the oldest active queued hold for that item. */
export function assignLibraryHold(current:LibraryHold,trustedTenantId:unknown,trustedActorId:unknown,input:unknown,queue:readonly LibraryHold[],availability:unknown,itemPolicy:unknown):LibraryHold{
  const tenantId=identifier(trustedTenantId,"trustedTenantId"),actorId=identifier(trustedActorId,"trustedActorId");assertTenant(current,tenantId);
  if(current.status!=="queued")throw new ConflictException("Only queued holds can be assigned a copy.");
  const source=strictRecord(input,["expectedVersion","assignedAt","reason"],["expectedVersion","assignedAt","reason"],"hold assignment");
  assertVersion(current,source.expectedVersion);
  const p=policyValues(itemPolicy,tenantId);if(p.policyId!==current.policyId)fail("Hold policy version cannot change during a queued hold.");
  const item=strictRecord(itemPolicy,["tenantId","policyId","maxActiveHoldsPerMember","holdExpiryDays","pickupWindowDays","itemId","holdable"],["tenantId","policyId","maxActiveHoldsPerMember","holdExpiryDays","pickupWindowDays","itemId","holdable"],"item hold policy");
  if(item.itemId!==current.itemId||item.holdable!==true)fail("Item hold policy does not match the queued hold.");
  const a=strictRecord(availability,["tenantId","itemId","itemCopyId","available"],["tenantId","itemId","itemCopyId","available"],"copy availability");
  if(a.tenantId!==tenantId||a.itemId!==current.itemId||a.available!==true)throw new ConflictException("No available copy exists for this hold.");
  const assignedAt=timestamp(source.assignedAt,"assignedAt");if(assignedAt>current.expiresAt)throw new ConflictException("Hold request has expired.");
  const queueSnapshot=snapshotQueue(queue,tenantId);
  if(new Set(queueSnapshot.map(h=>h.holdId)).size!==queueSnapshot.length||new Set(queueSnapshot.map(h=>h.idempotencyKey)).size!==queueSnapshot.length)fail("Trusted item queue contains duplicate hold IDs or idempotency keys.");
  const itemQueue=queueSnapshot.filter(h=>h.itemId===current.itemId&&h.status==="queued"&&h.expiresAt>assignedAt).slice().sort((x,y)=>x.placedAt.localeCompare(y.placedAt)||x.holdId.localeCompare(y.holdId));
  if(!itemQueue.some(h=>h.holdId===current.holdId))fail("Current hold is missing from the active trusted item queue.");
  if(itemQueue[0].holdId!==current.holdId)throw new ConflictException("An earlier hold has priority for this item.");
  const why=reason(source.reason,"reason"),copyId=identifier(a.itemCopyId,"itemCopyId");
  const pickupDeadline=plusDays(assignedAt,p.pickupWindowDays),version=current.version+1;
  return Object.freeze({...current,status:"ready",assignedCopyId:copyId,readyAt:assignedAt,pickupDeadline,queuePosition:0,version,events:Object.freeze([...current.events,event(current.holdId+":"+version,"assigned",actorId,assignedAt,why,version)])});
}

/** Fulfils a ready hold only against the exact trusted circulation loan created for its member and assigned copy. */
export function fulfilLibraryHold(current:LibraryHold,trustedTenantId:unknown,trustedActorId:unknown,input:unknown,checkoutEvidence:unknown):LibraryHold{
  const tenantId=identifier(trustedTenantId,"trustedTenantId"),actorId=identifier(trustedActorId,"trustedActorId");assertTenant(current,tenantId);
  if(current.status!=="ready"||!current.assignedCopyId)throw new ConflictException("Only ready holds can be fulfilled.");
  const source=strictRecord(input,["expectedVersion","fulfilledAt","reason"],["expectedVersion","fulfilledAt","reason"],"hold fulfilment");
  assertVersion(current,source.expectedVersion);
  const loan=strictRecord(checkoutEvidence,["tenantId","loanId","memberId","itemCopyId","itemId","checkedOutAt"],["tenantId","loanId","memberId","itemCopyId","itemId","checkedOutAt"],"checkout evidence");
  if(loan.tenantId!==tenantId||loan.memberId!==current.memberId||loan.itemCopyId!==current.assignedCopyId||loan.itemId!==current.itemId)fail("Checkout loan does not match the trusted hold/member/copy.");
  if(!current.pickupDeadline||!current.readyAt)fail("Ready hold is missing pickup window metadata.");
  const fulfilledAt=timestamp(source.fulfilledAt,"fulfilledAt"),checkedOutAt=timestamp(loan.checkedOutAt,"checkedOutAt");
  if(checkedOutAt<current.readyAt||checkedOutAt>current.pickupDeadline||fulfilledAt<checkedOutAt||fulfilledAt>current.pickupDeadline)fail("Hold fulfilment must occur within the pickup window.");
  const why=reason(source.reason,"reason"),loanId=identifier(loan.loanId,"loanId"),version=current.version+1;
  return Object.freeze({...current,status:"fulfilled",fulfilledAt,loanId,version,events:Object.freeze([...current.events,event(current.holdId+":"+version,"fulfilled",actorId,fulfilledAt,why,version)])});
}

/** Cancels a queued or ready hold with an attributable terminal event. */
export function cancelLibraryHold(current:LibraryHold,trustedTenantId:unknown,trustedActorId:unknown,input:unknown):LibraryHold{
  const tenantId=identifier(trustedTenantId,"trustedTenantId"),actorId=identifier(trustedActorId,"trustedActorId");assertTenant(current,tenantId);
  if(current.status!=="queued"&&current.status!=="ready")throw new ConflictException("Only active holds can be cancelled.");
  const source=strictRecord(input,["expectedVersion","cancelledAt","reason"],["expectedVersion","cancelledAt","reason"],"hold cancellation");
  assertVersion(current,source.expectedVersion);
  const at=timestamp(source.cancelledAt,"cancelledAt"),why=reason(source.reason,"reason"),version=current.version+1;
  return Object.freeze({...current,status:"cancelled",cancelledAt:at,version,events:Object.freeze([...current.events,event(current.holdId+":"+version,"cancelled",actorId,at,why,version)])});
}

/** Expires an uncollected ready hold only after its pickup deadline. */
export function expireLibraryHold(current:LibraryHold,trustedTenantId:unknown,trustedActorId:unknown,input:unknown):LibraryHold{
  const tenantId=identifier(trustedTenantId,"trustedTenantId"),actorId=identifier(trustedActorId,"trustedActorId");assertTenant(current,tenantId);
  if(current.status!=="ready"||!current.pickupDeadline)throw new ConflictException("Only ready holds can expire.");
  const source=strictRecord(input,["expectedVersion","expiredAt","reason"],["expectedVersion","expiredAt","reason"],"hold expiry");
  assertVersion(current,source.expectedVersion);
  const at=timestamp(source.expiredAt,"expiredAt");
  if(at<=current.pickupDeadline)throw new ConflictException("Pickup deadline has not elapsed.");
  const why=reason(source.reason,"reason"),version=current.version+1;
  return Object.freeze({...current,status:"expired",expiredAt:at,version,events:Object.freeze([...current.events,event(current.holdId+":"+version,"expired",actorId,at,why,version)])});
}
