import { useCallback, useEffect, useRef, useState } from "react";
import { parseActiveLearningOfferings } from "./learning-offerings.mjs";
type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;
type ActivityType = "reading" | "resource" | "video" | "task";
type CompletionMode = "acknowledge" | "submission" | "none";
type Activity = {
  _id:string; courseOfferingId:string; activityType:ActivityType; title:string; instructions:string;
  contentId:string|null; assignmentId:string|null; completionMode:CompletionMode;
  opensAt:string|null; closesAt:string|null; status:"draft"|"published"|"archived";
  completionState?:"completed"|"not_started"|"not_required";
};
const activityTypes:ActivityType[]=["reading","resource","video","task"];
function isActivity(value:unknown):value is Activity {
  if(!value||typeof value!=="object"||Array.isArray(value))return false;
  const row=value as Record<string,unknown>;
  return typeof row._id==="string"&&typeof row.courseOfferingId==="string"&&
    activityTypes.includes(row.activityType as ActivityType)&&typeof row.title==="string"&&
    typeof row.instructions==="string"&&["acknowledge","submission","none"].includes(String(row.completionMode))&&
    ["draft","published","archived"].includes(String(row.status))&&
    (row.completionState===undefined||["completed","not_started","not_required"].includes(String(row.completionState)));
}
function isList(value:unknown):value is {items:Activity[]} {
  return !!value&&typeof value==="object"&&!Array.isArray(value)&&Array.isArray((value as {items?:unknown}).items)&&
    (value as {items:unknown[]}).items.every(isActivity);
}
export default function LearningActivitiesWorkspace({request}:{request:ApiRequest}) {
  const sequence=useRef(0), mutation=useRef(0);
  const [offerings,setOfferings]=useState<Array<{_id:string;code?:string;title?:string}>>([]);
  const [offeringId,setOfferingId]=useState("");
  const [activities,setActivities]=useState<Activity[]>([]);
  const [mine,setMine]=useState<Activity[]>([]);
  const [activityType,setActivityType]=useState<ActivityType>("reading");
  const [completionMode,setCompletionMode]=useState<CompletionMode>("acknowledge");
  const [title,setTitle]=useState("");
  const [instructions,setInstructions]=useState("");
  const [contentId,setContentId]=useState("");
  const [assignmentId,setAssignmentId]=useState("");
  const [opensAt,setOpensAt]=useState("");
  const [closesAt,setClosesAt]=useState("");
  const [message,setMessage]=useState("");
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const load=useCallback(async()=>{
    const current=++sequence.current;setLoading(true);
    try {
      const tasks:Promise<unknown>[]=[request("/learning/activities/me")];
      if(offeringId)tasks.push(request("/learning/activities?courseOfferingId="+encodeURIComponent(offeringId)));
      const results=await Promise.allSettled(tasks);
      if(current!==sequence.current)return;
      if(results[0].status==="fulfilled"&&isList(results[0].value))setMine(results[0].value.items);
      else setMine([]);
      if(offeringId&&results[1]?.status==="fulfilled"&&isList(results[1].value)&&results[1].value.items.every(row=>row.courseOfferingId===offeringId))setActivities(results[1].value.items);
      else setActivities([]);
      setMessage(results.some(result=>result.status==="rejected")?"Some activity views are unavailable for this account; check the relevant learning permissions.":"");
    } finally {if(current===sequence.current)setLoading(false);}
  },[request,offeringId]);
  useEffect(()=>{
    let active=true;
    void request("/academic/course-offerings?status=active&limit=100").then((value:unknown)=>{
      if(!active)return;const parsed=parseActiveLearningOfferings(value);if(!parsed.valid)throw new Error("INVALID");
      setOfferings(parsed.items);setOfferingId(previous=>parsed.items.some(item=>item._id===previous)?previous:parsed.items[0]?._id??"");
    }).catch(()=>{if(active)setMessage("Verified active course offerings are unavailable.");});
    return()=>{active=false;sequence.current++;mutation.current++;};
  },[request]);
  useEffect(()=>{void load();},[load]);
  async function create(){
    if(!offeringId||!title.trim()||!instructions.trim())return;
    if(activityType==="task"&&(!assignmentId.trim()||completionMode!=="submission")){setMessage("Task activities require a published assignment and submission completion mode.");return;}
    if(activityType!=="task"&&completionMode==="submission"){setMessage("Only task activities use assignment submission completion.");return;}
    const current=++mutation.current;setBusy(true);setMessage("");
    try{
      await request("/learning/activities",{method:"POST",body:JSON.stringify({
        courseOfferingId:offeringId,activityType,title:title.trim(),instructions:instructions.trim(),completionMode,
        ...(contentId.trim()?{contentId:contentId.trim()}:{}),...(assignmentId.trim()?{assignmentId:assignmentId.trim()}:{}),
        ...(opensAt?{opensAt:new Date(opensAt).toISOString()}:{}),...(closesAt?{closesAt:new Date(closesAt).toISOString()}: {})
      })});
      if(current!==mutation.current)return;
      setTitle("");setInstructions("");setContentId("");setAssignmentId("");setOpensAt("");setClosesAt("");
      await load();setMessage("Activity draft created. Publish it when ready for enrolled learners.");
    }catch{if(current===mutation.current)setMessage("Activity could not be created. Check offering, linked published resources, completion mode and availability dates.");}
    finally{if(current===mutation.current)setBusy(false);}
  }
  async function action(id:string,kind:"publish"|"archive"|"complete"){
    const current=++mutation.current;setBusy(true);setMessage("");
    try{
      await request("/learning/activities/"+encodeURIComponent(id)+"/"+kind,{method:"POST"});
      if(current!==mutation.current)return;await load();
      setMessage(kind==="complete"?"Activity completion recorded.":kind==="publish"?"Activity published to eligible learners.":"Activity archived.");
    }catch{if(current===mutation.current)setMessage("Activity action was not completed. Verify the current state, enrollment and permissions.");}
    finally{if(current===mutation.current)setBusy(false);}
  }
  return <div className="workspace-stack">
    <section className="panel"><div className="panel-head"><div><p className="eyebrow">TEACHING & LEARNING · ACTIVITIES</p><h2>Learning activities and resources</h2><p>Publish scheduled course activities and track learner completion states.</p></div>
      <button type="button" className="btn secondary" onClick={()=>void load()} disabled={loading||busy}>↻ Refresh</button></div>
      {message&&<p className="alert" role="status">{message}</p>}
      <label>Active course offering<select value={offeringId} onChange={event=>setOfferingId(event.target.value)}><option value="">Select an offering</option>{offerings.map(item=><option key={item._id} value={item._id}>{item.code??item._id} · {item.title??"Course offering"}</option>)}</select></label>
    </section>
    <section className="panel"><h2>Create activity draft</h2>
      <div className="faculty-discovery-controls">
        <label>Activity type<select value={activityType} onChange={event=>{setActivityType(event.target.value as ActivityType);setCompletionMode(event.target.value==="task"?"submission":"acknowledge");}}>{activityTypes.map(type=><option key={type} value={type}>{type}</option>)}</select></label>
        <label>Completion mode<select value={completionMode} onChange={event=>setCompletionMode(event.target.value as CompletionMode)}><option value="acknowledge">Learner acknowledgement</option><option value="submission">Linked assignment submission</option><option value="none">No completion tracking</option></select></label>
      </div>
      <label>Title<input value={title} onChange={event=>setTitle(event.target.value)} maxLength={200}/></label>
      <label>Instructions<textarea rows={4} value={instructions} onChange={event=>setInstructions(event.target.value)} maxLength={10000}/></label>
      <div className="faculty-discovery-controls">
        <label>Published content ID (optional)<input value={contentId} onChange={event=>setContentId(event.target.value)} placeholder="Link to published LRN-002 content"/></label>
        <label>Published assignment ID (task only)<input value={assignmentId} onChange={event=>setAssignmentId(event.target.value)} placeholder="Link to published LRN-004 assignment"/></label>
      </div>
      <div className="faculty-discovery-controls"><label>Opens at (UTC)<input type="datetime-local" value={opensAt} onChange={event=>setOpensAt(event.target.value)}/></label>
        <label>Closes at (UTC)<input type="datetime-local" value={closesAt} onChange={event=>setClosesAt(event.target.value)}/></label></div>
      <button type="button" className="btn primary" onClick={()=>void create()} disabled={busy||!offeringId}>Create draft activity</button>
    </section>
    <section className="panel"><h2>Instructor activity register</h2>{loading?<p role="status">Loading activities…</p>:activities.length===0?<div className="empty"><p>No verified course activities are available.</p></div>:
      <div className="workspace-shortcut-grid">{activities.map(item=><article className="workspace-shortcut" key={item._id}>
        <div className="panel-head"><strong>{item.title}</strong><span className="pill">{item.status}</span></div><small>{item.activityType} · {item.completionMode}</small><p>{item.instructions}</p>
        {item.status==="draft"&&<button className="btn primary" type="button" disabled={busy} onClick={()=>void action(item._id,"publish")}>Publish</button>}
        {item.status!=="archived"&&<button className="btn secondary" type="button" disabled={busy} onClick={()=>void action(item._id,"archive")}>Archive</button>}
      </article>)}</div>}
    </section>
    <section className="panel"><h2>My available activities</h2><p>Activities appear only for active enrolments and within their configured availability window.</p>
      {mine.length===0?<div className="empty"><p>No currently available activities for the active student enrolments.</p></div>:
        <div className="workspace-shortcut-grid">{mine.map(item=><article className="workspace-shortcut" key={item._id}>
          <div className="panel-head"><strong>{item.title}</strong><span className="pill">{item.completionState??"unknown"}</span></div><small>{item.activityType}</small><p>{item.instructions}</p>
          {item.contentId&&<small>Linked published content: {item.contentId}</small>}
          {item.completionMode==="acknowledge"&&item.completionState!=="completed"&&<button className="btn primary" type="button" disabled={busy} onClick={()=>void action(item._id,"complete")}>Mark complete</button>}
        </article>)}</div>}
    </section>
  </div>;
}
