import { useCallback, useEffect, useRef, useState } from "react";

type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;
type CatalogRecord = { _id: string; accessionNumber: string; title: string; materialType: "book"|"journal"|"thesis"|"media"|"digital"; status: "active"|"withdrawn" };
type Loan = { _id:string; catalogRecordId:string; accessionNumber:string; title:string; borrowerSubjectId:string; status:"active"|"returned"; issuedAt:string; dueAt:string; returnedAt:string|null; renewalCount:number; updatedAt:string };
function isCatalog(value: unknown): value is {items:CatalogRecord[];limit:number} {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row=value as Record<string,unknown>;
  return Number.isInteger(row.limit)&&Number(row.limit)>=1&&Number(row.limit)<=100&&Array.isArray(row.items)&&row.items.length<=Number(row.limit)&&row.items.every(item=>{
    if(!item||typeof item!=="object"||Array.isArray(item))return false;
    const record=item as Record<string,unknown>;
    return typeof record._id==="string"&&typeof record.accessionNumber==="string"&&typeof record.title==="string"&&
      ["book","journal","thesis","media","digital"].includes(String(record.materialType))&&record.status==="active";
  });
}
function isLoan(value: unknown): value is Loan {
  if(!value||typeof value!=="object"||Array.isArray(value))return false;
  const row=value as Record<string,unknown>;
  return typeof row._id==="string"&&typeof row.catalogRecordId==="string"&&typeof row.accessionNumber==="string"&&
    typeof row.title==="string"&&typeof row.borrowerSubjectId==="string"&&["active","returned"].includes(String(row.status))&&
    typeof row.issuedAt==="string"&&Number.isFinite(Date.parse(row.issuedAt))&&typeof row.dueAt==="string"&&Number.isFinite(Date.parse(row.dueAt))&&
    (row.returnedAt===null||(typeof row.returnedAt==="string"&&Number.isFinite(Date.parse(row.returnedAt))))&&
    Number.isInteger(row.renewalCount)&&Number(row.renewalCount)>=0&&Number(row.renewalCount)<=2&&
    typeof row.updatedAt==="string"&&Number.isFinite(Date.parse(row.updatedAt));
}
function isLoanList(value: unknown): value is {items:Loan[];limit:number} {
  if(!value||typeof value!=="object"||Array.isArray(value))return false;
  const row=value as Record<string,unknown>;
  return Number.isInteger(row.limit)&&Array.isArray(row.items)&&row.items.length<=Number(row.limit)&&row.items.every(isLoan);
}
export default function LibraryCirculationWorkspace({request}:{request:ApiRequest}) {
  const sequence=useRef(0),mutation=useRef(0);
  const [catalog,setCatalog]=useState<CatalogRecord[]>([]);
  const [loans,setLoans]=useState<Loan[]>([]);
  const [selected,setSelected]=useState("");
  const [state,setState]=useState<"loading"|"ready"|"unavailable">("loading");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const load=useCallback(async()=>{
    const current=++sequence.current;setState("loading");setMessage("");
    const [catalogResult,loanResult]=await Promise.allSettled([
      request<unknown>("/library/catalog?limit=100"),
      request<unknown>("/library/loans/me?limit=100")
    ]);
    if(current!==sequence.current)return;
    if(catalogResult.status==="fulfilled"&&isCatalog(catalogResult.value)){
      setCatalog(catalogResult.value.items.filter(item=>item.materialType!=="digital"&&item.status==="active"));
    }else setCatalog([]);
    if(loanResult.status==="fulfilled"&&isLoanList(loanResult.value)){
      setLoans(loanResult.value.items);
      setState("ready");
    }else{
      setLoans([]);
      setState("unavailable");
      setMessage(loanResult.status==="rejected"&&loanResult.reason instanceof Error&&loanResult.reason.message==="AUTH"
        ?"Library loan access is not enabled for this account."
        :"Library loans could not be verified. No sample loans are displayed.");
    }
  },[request]);
  useEffect(()=>{
    void load();
    const invalidate=()=>{sequence.current++;mutation.current++;setLoans([]);setCatalog([]);setState("unavailable");setMessage("Institution or session changed. Refresh after confirming your active tenant and sign-in.");};
    window.addEventListener("ulms:tenant-context-changed",invalidate);
    window.addEventListener("ulms:session-expired",invalidate);
    return()=>{sequence.current++;mutation.current++;window.removeEventListener("ulms:tenant-context-changed",invalidate);window.removeEventListener("ulms:session-expired",invalidate);};
  },[load]);
  async function checkout(){
    if(!selected||busy)return;
    const current=++mutation.current;setBusy(true);setMessage("");
    try{
      const result:unknown=await request("/library/loans/checkout",{method:"POST",body:JSON.stringify({catalogRecordId:selected})});
      if(!isLoan(result)||result.status!=="active"||result.catalogRecordId!==selected)throw new Error("INVALID_RESPONSE");
      if(current!==mutation.current)return;
      setSelected("");await load();if(current===mutation.current)setMessage("Library item checked out. The due date is shown below.");
    }catch(error){
      if(current===mutation.current)setMessage(error instanceof Error&&error.message==="AUTH"
        ?"You are not authorized to check out library items."
        :"Checkout could not be completed. The item may already be on loan or no longer active.");
    }finally{if(current===mutation.current)setBusy(false);}
  }
  async function mutate(loan:Loan,action:"renew"|"return"){
    if(busy||loan.status!=="active")return;
    const current=++mutation.current;setBusy(true);setMessage("");
    try{
      const result:unknown=await request("/library/loans/"+encodeURIComponent(loan._id)+"/"+action,{
        method:"POST",body:JSON.stringify({expectedUpdatedAt:loan.updatedAt})
      });
      if(!isLoan(result)||result._id!==loan._id||(action==="return"&&result.status!=="returned")||(action==="renew"&&result.status!=="active"))throw new Error("INVALID_RESPONSE");
      if(current!==mutation.current)return;
      await load();if(current===mutation.current)setMessage(action==="renew"?"Loan renewed.":"Library item returned.");
    }catch(error){
      if(current===mutation.current)setMessage(error instanceof Error&&error.message==="AUTH"
        ?"Your role does not permit this loan action."
        :"The loan changed or is no longer eligible. Refresh and verify its current status.");
    }finally{if(current===mutation.current)setBusy(false);}
  }
  const now=Date.now();
  return <section className="panel">
    <div className="panel-head"><div><p className="eyebrow">LIBRARY SERVICES · CIRCULATION</p><h2>My library loans</h2><p>Check out available physical catalog items, renew eligible loans and record returns.</p></div>
      <button type="button" className="btn secondary" onClick={()=>void load()} disabled={state==="loading"||busy}>↻ Refresh</button></div>
    {message&&<p className="alert" role="status">{message}</p>}
    <div className="faculty-discovery-controls">
      <label>Available physical catalog item<select value={selected} onChange={event=>setSelected(event.target.value)} disabled={busy||state!=="ready"}>
        <option value="">Select an active physical item</option>{catalog.map(item=><option key={item._id} value={item._id}>{item.accessionNumber} · {item.title} ({item.materialType})</option>)}
      </select></label>
      <button type="button" className="btn primary" onClick={()=>void checkout()} disabled={!selected||busy||state!=="ready"}>Check out item</button>
    </div>
    {state==="loading"?<p role="status">Loading tenant library loans…</p>:state==="unavailable"?<div className="empty"><p>Loan information is unavailable.</p></div>:
      <div className="table-scroll"><table><thead><tr><th>Item</th><th>Issued</th><th>Due</th><th>Status</th><th>Actions</th></tr></thead><tbody>
        {loans.map(loan=>{const overdue=loan.status==="active"&&Date.parse(loan.dueAt)<now;return <tr key={loan._id}>
          <td><strong>{loan.title}</strong><p>{loan.accessionNumber}</p></td><td>{new Date(loan.issuedAt).toLocaleDateString()}</td>
          <td>{new Date(loan.dueAt).toLocaleDateString()}</td><td><span className={"pill "+(loan.status==="returned"?"green":overdue?"amber":"")}>{loan.status==="returned"?"Returned":overdue?"Overdue":"On loan"}</span></td>
          <td>{loan.status==="active"? <div className="workspace-actions">
            <button type="button" className="btn secondary" onClick={()=>void mutate(loan,"renew")} disabled={busy||overdue||loan.renewalCount>=2}>Renew ({loan.renewalCount}/2)</button>
            <button type="button" className="btn secondary" onClick={()=>void mutate(loan,"return")} disabled={busy}>Return</button>
          </div>:"—"}</td></tr>;})}
        {loans.length===0&&<tr><td colSpan={5}>No loans recorded for this signed-in account.</td></tr>}
      </tbody></table></div>}
    <p className="form-hint">Self-service circulation uses a 21-day initial loan period and up to two 14-day renewals. Overdue loans cannot be renewed. Holds, fines, staff-mediated borrower issue and institutional loan-policy configuration remain separate acceptance work.</p>
  </section>;
}
