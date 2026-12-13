import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { isStudentOfferingList, isMyEnrollmentList, type StudentEnrollment } from "./student-enrollment-contract.mjs";
import type { AcademicCourseOffering } from "./course-offering-contract.mjs";

type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;

export default function StudentEnrollmentWorkspace({ request }: { request: ApiRequest }) {
  const [offerings, setOfferings] = useState<AcademicCourseOffering[]>([]);
  const [enrollments, setEnrollments] = useState<StudentEnrollment[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedOffering, setSelectedOffering] = useState("");
  const [withdrawal, setWithdrawal] = useState<StudentEnrollment | null>(null);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [loadError, setLoadError] = useState("");

  const load = useCallback(async (): Promise<boolean> => {
    setLoading(true); setLoadError(""); setMessage("");
    try {
      const [available, mine] = await Promise.all([
        request<unknown>("/academic/enrollments/me/available-offerings"),
        request<unknown>("/academic/enrollments/me")
      ]);
      if (!isStudentOfferingList(available) || !isMyEnrollmentList(mine)) {
        throw new Error("The self-service enrolment response failed validation. No unverified records were displayed.");
      }
      setOfferings(available.items);
      setEnrollments(mine.items);
      setSelectedOffering(current => current && available.items.some(item => item._id === current) ? current : available.items[0]?._id ?? "");
      return true;
    } catch (error) {
      setOfferings([]); setEnrollments([]);
      setLoadError(error instanceof Error ? error.message : "Your enrolment information could not be loaded.");
      return false;
    } finally { setLoading(false); }
  }, [request]);

  useEffect(() => { void load(); }, [load]);

  const activeEnrollments = useMemo(() => enrollments.filter(item => item.status === "active"), [enrollments]);

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedOffering) return;
    setSaving(true); setMessage("");
    try {
      await request("/academic/enrollments/me", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ courseOfferingId: selectedOffering })
      });
      const refreshed = await load();
      setMessage(refreshed ? "Your registration request was accepted. The refreshed register is shown above." : "The registration request was accepted, but your enrolment register could not be refreshed. Reload before relying on the displayed state.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The course registration could not be completed.");
    } finally { setSaving(false); }
  }

  async function withdraw(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!withdrawal || reason.trim().length < 5) return;
    setSaving(true); setMessage("");
    try {
      await request("/academic/enrollments/me/" + encodeURIComponent(withdrawal.resourceId) + "/withdraw", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ expectedUpdatedAt: withdrawal.updatedAt, reason: reason.trim() })
      });
      setWithdrawal(null); setReason("");
      const refreshed = await load();
      setMessage(refreshed ? "Your withdrawal request was accepted. The refreshed enrolment register is shown above." : "The withdrawal request was accepted, but your enrolment register could not be refreshed. Reload before relying on the displayed state.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The enrolment could not be withdrawn.");
    } finally { setSaving(false); }
  }

  return <section className="workspace-stack">
    <section className="panel">
      <div className="panel-head"><div><p className="eyebrow">STUDENT SELF-SERVICE</p><h2>Course registration</h2>
        <p>Register only in offerings eligible for your effective published programme curriculum and currently open registration window.</p></div>
        <button type="button" className="btn secondary" disabled={loading || saving} onClick={() => void load()}>Refresh</button></div>
      {loadError && <div className="alert" role="alert">{loadError}</div>}
      {message && <div className="alert" role="status">{message}</div>}
      <form className="form-panel" onSubmit={register}>
        <label>Eligible course offering<select value={selectedOffering} onChange={event => setSelectedOffering(event.target.value)} disabled={loading || saving}>
          <option value="">Select an eligible offering</option>
          {offerings.map(item => <option key={item._id} value={item._id}>{item.code} · {item.title} · {item.academicTermId}</option>)}
        </select></label>
        <div className="form-actions"><button type="submit" className="btn primary" disabled={loading || saving || !selectedOffering}>{saving ? "Submitting…" : "Register for course"}</button></div>
      </form>
      {!loading && !loadError && offerings.length === 0 && <p className="inline-note">No eligible offerings are currently available. Availability is determined by your published curriculum and institutional registration windows.</p>}
    </section>
    <section className="panel">
      <div className="panel-head"><div><h2>My enrolments</h2><p>{activeEnrollments.length} active registration(s)</p></div></div>
      {loading ? <p className="loading">Loading your enrolments…</p> : activeEnrollments.length === 0
        ? <div className="empty"><h3>No active enrolments</h3><p>Your active course registrations will appear here.</p></div>
        : <div className="table-scroll"><table className="data-table"><thead><tr><th>Course</th><th>Enrolment reference</th><th>Last updated</th><th>Action</th></tr></thead><tbody>
          {activeEnrollments.map(item => <tr key={item.resourceId}><td>{item.displayName}</td><td><code>{item.resourceId}</code></td><td>{new Date(item.updatedAt).toLocaleString()}</td><td><button type="button" className="text-button" disabled={saving} onClick={() => {setWithdrawal(item);setReason("");}}>Withdraw</button></td></tr>)}
        </tbody></table></div>}
      {withdrawal && <form className="form-panel" onSubmit={withdraw}>
        <h3>Withdraw {withdrawal.displayName}</h3>
        <label>Reason (5–500 characters)<textarea required minLength={5} maxLength={500} rows={3} value={reason} onChange={event => setReason(event.target.value)} /></label>
        <div className="form-actions"><button type="submit" className="btn primary" disabled={saving || reason.trim().length < 5}>Confirm withdrawal</button><button type="button" className="btn secondary" disabled={saving} onClick={() => {setWithdrawal(null);setReason("");}}>Cancel</button></div>
      </form>}
    </section>
  </section>;
}
