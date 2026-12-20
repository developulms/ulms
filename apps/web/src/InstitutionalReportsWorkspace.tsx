import { useCallback, useEffect, useRef, useState } from "react";
type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;
type ResourceCount = { resourceType:string; status:string; count:number };
type Summary = { generatedAt:string; totals:Record<string,number>; byStatus:ResourceCount[] };
type Enrollment = { courseOfferingId:string; activeEnrollments:number };
type EnrollmentReport = { generatedAt:string; items:Enrollment[]; limit:number };
type ProgrammeEnrollment = { programId:string; programName:string; activeEnrollments:number; activeOfferings:number };
type ProgrammeEnrollmentReport = { generatedAt:string; items:ProgrammeEnrollment[]; limit:number };
const metricKeys = ["student","staff","course_offering","enrollment","academic_program","organization","department","faculty"];
const labels:Record<string,string> = {
  student:"Students", staff:"Staff", course_offering:"Course offerings", enrollment:"Enrollments",
  academic_program:"Academic programmes", organization:"Organizations", department:"Departments", faculty:"Faculties"
};
function isSummary(value:unknown):value is Summary {
  if(!value||typeof value!=="object"||Array.isArray(value))return false;
  const row=value as Record<string,unknown>;
  if(typeof row.generatedAt!=="string"||!Number.isFinite(Date.parse(row.generatedAt))||
     !row.totals||typeof row.totals!=="object"||Array.isArray(row.totals)||!Array.isArray(row.byStatus))return false;
  const totals=row.totals as Record<string,unknown>;
  return metricKeys.every(key=>Number.isSafeInteger(totals[key])&&Number(totals[key])>=0)&&
    row.byStatus.length<=200&&row.byStatus.every(item=>{
      if(!item||typeof item!=="object"||Array.isArray(item))return false;
      const count=item as Record<string,unknown>;
      return typeof count.resourceType==="string"&&typeof count.status==="string"&&
        Number.isSafeInteger(count.count)&&Number(count.count)>=0;
    });
}
function isProgrammeEnrollmentReport(value:unknown):value is ProgrammeEnrollmentReport {
  if(!value||typeof value!=="object"||Array.isArray(value))return false;
  const row=value as Record<string,unknown>;
  return typeof row.generatedAt==="string"&&Number.isFinite(Date.parse(row.generatedAt))&&
    Number.isInteger(row.limit)&&Number(row.limit)>=1&&Number(row.limit)<=100&&Array.isArray(row.items)&&
    row.items.length<=Number(row.limit)&&row.items.every(item=>{
      if(!item||typeof item!=="object"||Array.isArray(item))return false;
      const entry=item as Record<string,unknown>;
      return typeof entry.programId==="string"&&typeof entry.programName==="string"&&
        Number.isSafeInteger(entry.activeEnrollments)&&Number(entry.activeEnrollments)>=0&&
        Number.isSafeInteger(entry.activeOfferings)&&Number(entry.activeOfferings)>=0;
    });
}
function isEnrollmentReport(value:unknown):value is EnrollmentReport {
  if(!value||typeof value!=="object"||Array.isArray(value))return false;
  const row=value as Record<string,unknown>;
  return typeof row.generatedAt==="string"&&Number.isFinite(Date.parse(row.generatedAt))&&
    Number.isInteger(row.limit)&&Number(row.limit)>=1&&Number(row.limit)<=100&&Array.isArray(row.items)&&
    row.items.length<=Number(row.limit)&&row.items.every(item=>{
      if(!item||typeof item!=="object"||Array.isArray(item))return false;
      const entry=item as Record<string,unknown>;
      return typeof entry.courseOfferingId==="string"&&Number.isSafeInteger(entry.activeEnrollments)&&Number(entry.activeEnrollments)>=0;
    });
}
export default function InstitutionalReportsWorkspace({request}:{request:ApiRequest}) {
  const sequence=useRef(0);
  const [summary,setSummary]=useState<Summary|null>(null);
  const [enrollments,setEnrollments]=useState<Enrollment[]>([]);\n  const [programmeEnrollments,setProgrammeEnrollments]=useState<ProgrammeEnrollment[]>([]);
  const [loading,setLoading]=useState(true);
  const [message,setMessage]=useState("");
  const load=useCallback(async()=>{
    const current=++sequence.current;setLoading(true);setMessage("");
    const results=await Promise.allSettled([
      request("/analytics/reports/operational-summary"),
      request("/analytics/reports/enrollment-by-offering?limit=50")
    ]);
    if(current!==sequence.current)return;
    const first=results[0],second=results[1],third=results[2];
    if(first.status==="fulfilled"&&isSummary(first.value))setSummary(first.value);else setSummary(null);
    if(second.status==="fulfilled"&&isEnrollmentReport(second.value))setEnrollments(second.value.items);else setEnrollments([]);\n    if(third.status==="fulfilled"&&isProgrammeEnrollmentReport(third.value))setProgrammeEnrollments(third.value.items);else setProgrammeEnrollments([]);
    if(results.some((result,index)=>result.status==="rejected"||
      (result.status==="fulfilled"&&(index===0?!isSummary(result.value):index===1?!isEnrollmentReport(result.value):!isProgrammeEnrollmentReport(result.value))))) {
      setMessage("Some reports are unavailable or could not be validated. Check analytics.report.read access and retry.");
    }
    setLoading(false);
  },[request]);
  useEffect(()=>{void load();return()=>{sequence.current++;};},[load]);
  return <div className="workspace-stack">
    <section className="panel"><div className="panel-head"><div><p className="eyebrow">INSTITUTIONAL INTELLIGENCE</p><h2>Institutional reports</h2><p>Tenant-scoped operational indicators from verified institutional resource records.</p></div>
      <button type="button" className="btn secondary" onClick={()=>void load()} disabled={loading}>↻ Refresh reports</button></div>
      {message&&<p className="alert" role="status">{message}</p>}
      {loading?<p role="status">Loading authorized institutional reports…</p>:!summary?<div className="empty"><p>No verified operational summary is available.</p></div>:
        <><p className="form-hint">Generated {new Date(summary.generatedAt).toLocaleString()}</p>
          <div className="workspace-shortcut-grid">{metricKeys.map(key=><article className="workspace-shortcut" key={key}>
            <small>{labels[key]??key}</small><strong className="metric-value">{summary.totals[key].toLocaleString()}</strong>
          </article>)}</div>
          <h3>Resource status breakdown</h3>
          <div className="table-scroll"><table><thead><tr><th>Resource</th><th>Status</th><th>Records</th></tr></thead><tbody>
            {summary.byStatus.map((row,index)=><tr key={row.resourceType+":"+row.status+":"+index}><td>{labels[row.resourceType]??row.resourceType}</td><td>{row.status}</td><td>{row.count.toLocaleString()}</td></tr>)}
            {summary.byStatus.length===0&&<tr><td colSpan={3}>No matching resource records are available.</td></tr>}
          </tbody></table></div>
        </>}
    </section>
    <section className="panel"><h2>Active enrollments by course offering</h2>
      <p>Counts include active enrollment records within the authenticated tenant only.</p>
      {loading?<p>Loading enrollment report…</p>:<div className="table-scroll"><table><thead><tr><th>Course offering ID</th><th>Active enrollments</th></tr></thead><tbody>
        {enrollments.map(item=><tr key={item.courseOfferingId}><td>{item.courseOfferingId}</td><td>{item.activeEnrollments.toLocaleString()}</td></tr>)}
        {enrollments.length===0&&<tr><td colSpan={2}>No active enrollment groups are available.</td></tr>}
      </tbody></table></div>}
    </section>
  </div>;
}
