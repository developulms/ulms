import { useCallback, useEffect, useRef, useState } from "react";
type ApiRequest=<T>(path:string,init?:RequestInit)=>Promise<T>;
type CatalogRecord={_id:string;accessionNumber:string;title:string;materialType:"book"|"journal"|"thesis"|"media"|"digital";status:"active"|"withdrawn"};
type Hold={_id:string;catalogRecordId:string;accessionNumber:string;title:string;borrowerSubjectId:string;status:"queued"|"ready"|"fulfilled"|"cancelled"|"expired";active:boolean;queueSequence:number;queueEnteredAt:string;pickupExpiresAt:string|null;fulfilledAt:string|null;cancelledAt:string|null;createdAt:string};
function isCatalogList(value:unknown):value is {items:CatalogRecord[];limit:number}{
 if(!value||typeof value!=="object"||Array.isArray(value))return false;
 const row=value as Record<string,unknown>;
 return Number.isInteger(row.limit)&&Number(row.limit)>=1&&Number(row.limit)<=100&&Array.isArray(row.items)&&row.items.length<=Number(row.limit)&&row.items.every(item=>{
  if(!item||typeof item!=="object"||Array.isArray(item))return false;const v=item as Record<string,unknown>;
  return typeof v._id==="string"&&typeof v.accessionNumber==="string"&&typeof v.title==="string"&&["book","journal","thesis","media","digital"].includes(String(v.materialType))&&v.status==="active";
 });
}
function isHold(value:unknown):value is Hold{
 if(!value||typeof value!=="object"||Array.isArray(value))return false;const v=value as Record<string,unknown>;
 return typeof v._id==="string"&&typeof v.catalogRecordId==="string"&&typeof v.accessionNumber==="string"&&typeof v.title==="string"&&
  typeof v.borrowerSubjectId==="string"&&["queued","ready","fulfilled","cancelled","expired"].includes(String(v.status))&&typeof v.active==="boolean"&&
  Number.isInteger(v.queueSequence)&&Number(v.queueSequence)>=1&&typeof v.queueEnteredAt==="string"&&Number.isFinite(Date.parse(v.queueEnteredAt))&&
  (v.pickupExpiresAt===null||(typeof v.pickupExpiresAt==="string"&&Number.isFinite(Date.parse(v.pickupExpiresAt))))&&
  (v.fulfilledAt===null||(typeof v.fulfilledAt==="string"&&Number.isFinite(Date.parse(v.fulfilledAt))))&&
  (v.cancelledAt===null||(typeof v.cancelledAt==="string"&&Number.isFinite(Date.parse(v.cancelledAt))))&&
  typeof v.createdAt==="string"&&Number.isFinite(Date.parse(v.createdAt));
}
function isHoldList(value:unknown):value is {items:Hold[];limit:number}{
 if(!value||typeof value!=="object"||Array.isArray(value))return false;const v=value as Record<string,unknown>;
 return Number.isInteger(v.limit)&&Number(v.limit)>=1&&Number(v.limit)<=100&&Array.isArray(v.items)&&v.items.length<=Number(v.limit)&&v.items.every(isHold);
}
export default function LibraryHoldsWorkspace({request}:{request:ApiRequest}){
 const sequence=useRef(0),mutation=useRef(0);
 const [catalog,setCatalog]=useState<CatalogRecord[]>([]),[holds,setHolds]=useState<Hold[]>([]);
 const [selected,setSelected]=useState(""),[state,setState]=useState<"loading"|"ready"|"unavailable">("loading");
 const [busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const load=useCallback(async()=>{
  const current=++sequence.current;setState("loading");setMessage("");
  const [catalogResult,holdResult]=await Promise.allSettled([
   request<unknown>("/library/catalog?limit=100"),request<unknown>("/library/holds/me?limit=100")
  ]);
  if(current!==sequence.current)return;
  if(catalogResult.status==="fulfilled"&&isCatalogList(catalogResult.value))setCatalog(catalogResult.value.items.filter(x=>x.materialType!=="digital"&&x.status==="active"));
  else setCatalog([]);
  if(holdResult.status==="fulfilled"&&isHoldList(holdResult.value)){setHolds(holdResult.value.items);setState("ready");}
  else{setHolds([]);setState("unavailable");setMessage(holdResult.status==="rejected"&&holdResult.reason instanceof Error&&holdResult.reason.message==="AUTH"?"Library reservation access is not enabled for this account.":"Reservation information could not be validated. No sample holds are displayed.");}
 },[request]);
 useEffect(()=>{
  void load();
  const invalidate=()=>{sequence.current++;mutation.current++;setHolds([]);setCatalog([]);setState("unavailable");setMessage("Institution or session changed. Refresh after confirming your active tenant and sign-in.");};
  window.addEventListener("ulms:tenant-context-changed",invalidate);window.addEventListener("ulms:session-expired",invalidate);
  return()=>{sequence.current++;mutation.current++;window.removeEventListener("ulms:tenant-context-changed",invalidate);window.removeEventListener("ulms:session-expired",invalidate);};
 },[load]);
 async function place(){
  if(!selected||busy)return;const current=++mutation.current;setBusy(true);setMessage("");
  try{
   const result:unknown=await request("/library/holds",{method:"POST",body:JSON.stringify({catalogRecordId:selected})});
   if(!isHold(result)||result.catalogRecordId!==selected||!result.active)throw new Error("INVALID_RESPONSE");
   if(current!==mutation.current)return;setSelected("");await load();if(current===mutation.current)setMessage(result.status==="ready"?"Hold placed. The item is ready for pickup for 72 hours.":"Hold placed in the item queue.");
  }catch(error){if(current===mutation.current)setMessage(error instanceof Error&&error.message==="AUTH"?"You are not authorized to place library holds.":"The hold could not be placed. You may already have an active hold for this item.");}
  finally{if(current===mutation.current)setBusy(false);}
 }
 async function cancel(hold:Hold){
  if(busy||!hold.active)return;const current=++mutation.current;setBusy(true);setMessage("");
  try{
   const result:unknown=await request("/library/holds/"+encodeURIComponent(hold._id)+"/cancel",{method:"POST"});
   if(!isHold(result)||result._id!==hold._id||result.status!=="cancelled"||result.active)throw new Error("INVALID_RESPONSE");
   if(current!==mutation.current)return;await load();if(current===mutation.current)setMessage("Reservation cancelled. The next eligible borrower may have been promoted.");
  }catch(error){if(current===mutation.current)setMessage(error instanceof Error&&error.message==="AUTH"?"You are not authorized to cancel this reservation.":"The reservation changed or is no longer cancellable. Refresh and verify its current status.");}
  finally{if(current===mutation.current)setBusy(false);}
 }
 return <section className="panel">
  <div className="panel-head"><div><p className="eyebrow">LIBRARY SERVICES · RESERVATIONS</p><h2>My reservations and holds</h2><p>Join the queue for physical items, track pickup windows and cancel active holds.</p></div>
   <button type="button" className="btn secondary" onClick={()=>void load()} disabled={state==="loading"||busy}>↻ Refresh</button></div>
  {message&&<p className="alert" role="status">{message}</p>}
  <div className="faculty-discovery-controls"><label>Physical catalog item<select value={selected} onChange={event=>setSelected(event.target.value)} disabled={busy||state!=="ready"}>
   <option value="">Select an active physical item</option>{catalog.map(item=><option key={item._id} value={item._id}>{item.accessionNumber} · {item.title}</option>)}
  </select></label><button type="button" className="btn primary" onClick={()=>void place()} disabled={!selected||busy||state!=="ready"}>Place hold</button></div>
  {state==="loading"?<p role="status">Loading reservations…</p>:state==="unavailable"?<div className="empty"><p>Reservation information is unavailable.</p></div>:
   <div className="table-scroll"><table><thead><tr><th>Item</th><th>Queue entered</th><th>Status</th><th>Pickup expiry</th><th>Action</th></tr></thead><tbody>
    {holds.map(hold=><tr key={hold._id}><td><strong>{hold.title}</strong><p>{hold.accessionNumber}</p></td>
     <td>{new Date(hold.queueEnteredAt).toLocaleDateString()}</td>
     <td><span className={"pill "+(hold.status==="ready"?"green":hold.status==="queued"?"amber":"")}>{hold.status}</span></td>
     <td>{hold.pickupExpiresAt?new Date(hold.pickupExpiresAt).toLocaleString():"—"}</td>
     <td>{hold.active?<button type="button" className="btn secondary" onClick={()=>void cancel(hold)} disabled={busy}>Cancel hold</button>:"—"}</td></tr>)}
    {holds.length===0&&<tr><td colSpan={5}>No reservations recorded for this signed-in account.</td></tr>}
   </tbody></table></div>}
  <p className="form-hint">Only active physical catalog items can be reserved. The first eligible hold becomes ready when an item is available; pickup is reserved for 72 hours. Expiry is processed when the queue is next accessed or the item is checked out/returned. Staff override, notifications and scheduled expiry processing remain outstanding.</p>
 </section>;
}
