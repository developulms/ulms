import { useEffect, useRef, useState, type FormEvent } from "react";
import { getActiveTenantId } from "./auth-client";
import { validateStudentProfileRecord, type StudentProfileRecord } from "./student-profile-contract.mjs";

type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;
type Draft = {
  legalGivenName: string;
  legalFamilyName: string;
  preferredName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
};
function toDraft(profile: StudentProfileRecord): Draft {
  return {
    legalGivenName: profile.legalGivenName,
    legalFamilyName: profile.legalFamilyName,
    preferredName: profile.preferredName ?? "",
    email: profile.email ?? "",
    phone: profile.phone ?? "",
    dateOfBirth: profile.dateOfBirth ?? ""
  };
}
export default function StudentRecordsWorkspace({ request }: { request: ApiRequest }) {
  const loadSequence = useRef(0);
  const mutationSequence = useRef(0);
  const [studentId, setStudentId] = useState("");
  const [profile, setProfile] = useState<StudentProfileRecord | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const invalidate = (message: string) => {
      loadSequence.current += 1;
      mutationSequence.current += 1;
      setLoading(false);
      setSaving(false);
      setProfile(null);
      setDraft(null);
      setEditing(false);
      setError(message);
      setNotice("");
    };
    const tenantChanged = () => invalidate("The active institution changed. Load the student record again in the selected institution.");
    const sessionExpired = () => invalidate("Your session has expired. Sign in again before accessing student records.");
    window.addEventListener("ulms:tenant-context-changed", tenantChanged);
    window.addEventListener("ulms:session-expired", sessionExpired);
    return () => {
      loadSequence.current += 1;
      mutationSequence.current += 1;
      window.removeEventListener("ulms:tenant-context-changed", tenantChanged);
      window.removeEventListener("ulms:session-expired", sessionExpired);
    };
  }, []);

  async function load(event?: FormEvent) {
    event?.preventDefault();
    const id = studentId.trim();
    const tenantId = getActiveTenantId();
    if (!tenantId) {
      setError("Select an active institution before viewing student records.");
      return;
    }
    if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(id)) {
      setError("Enter a valid student resource identifier.");
      return;
    }
    const sequence = ++loadSequence.current;
    mutationSequence.current += 1;
    setLoading(true);
    setError("");
    setNotice("");
    setProfile(null);
    setDraft(null);
    setEditing(false);
    try {
      const value = await request<unknown>("/people/students/" + encodeURIComponent(id) + "/profile");
      if (sequence !== loadSequence.current) return;
      if (getActiveTenantId() !== tenantId) throw new Error("The active institution changed while loading.");
      const record = validateStudentProfileRecord(value, { tenantId, studentId: id });
      setProfile(record);
      setDraft(toDraft(record));
    } catch {
      if (sequence === loadSequence.current) {
        setError(getActiveTenantId() === tenantId
          ? "The student profile is unavailable in this institution or your account does not have permission to view it."
          : "The active institution changed while loading. Select the intended institution and load the record again.");
      }
    } finally {
      if (sequence === loadSequence.current) setLoading(false);
    }
  }

  function change<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft(current => current ? { ...current, [key]: value } : current);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile || !draft) return;
    const tenantId = getActiveTenantId();
    if (!tenantId || tenantId !== profile.tenantId) {
      setError("The active institution changed. Reload the student record before saving.");
      return;
    }
    const sequence = ++mutationSequence.current;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const value = await request<unknown>("/people/students/" + encodeURIComponent(profile.studentId) + "/profile", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...draft,
          dateOfBirth: draft.dateOfBirth || null,
          requestId: crypto.randomUUID(),
          expectedVersion: profile.version
        })
      });
      if (sequence !== mutationSequence.current) return;
      if (getActiveTenantId() !== tenantId) {
        setError("The active institution changed while saving. Reload the student record before continuing.");
        return;
      }
      const updated = validateStudentProfileRecord(value, { tenantId, studentId: profile.studentId });
      setProfile(updated);
      setDraft(toDraft(updated));
      setEditing(false);
      setNotice("Student profile updated.");
    } catch {
      if (sequence !== mutationSequence.current) return;
      setError(getActiveTenantId() === tenantId
        ? "The student profile could not be saved. Check your student-profile permissions and record version, then reload before retrying."
        : "The active institution changed while saving. Reload the student record before continuing.");
    } finally {
      if (sequence === mutationSequence.current) setSaving(false);
    }
  }

  return (
    <div className="workspace-stack">
      <section className="panel">
        <p className="eyebrow">STUDENT RECORDS</p>
        <div className="panel-head">
          <div>
            <h2>Student profile administration</h2>
            <p>Retrieve and maintain an individual student profile in the active institution.</p>
          </div>
          <span className="pill"><i />Tenant-scoped API</span>
        </div>
        <p className="inline-note">The server enforces people.student.profile.read/manage permissions. This workspace does not provide an unrestricted directory search; use an existing student resource identifier.</p>
      </section>
      <section className="panel">
        <form className="form-panel" onSubmit={load}>
          <label>Student identifier
            <input required maxLength={128} pattern="[A-Za-z0-9][A-Za-z0-9._:-]{0,127}" value={studentId} onChange={event => setStudentId(event.target.value)} placeholder="Enter an existing student resource ID" />
          </label>
          <div className="form-actions">
            <button className="btn primary" type="submit" disabled={loading || !studentId.trim()}>{loading ? "Loading…" : "Load student profile"}</button>
          </div>
        </form>
        {error && <p className="inline-note" role="alert">{error}</p>}
        {notice && <p className="inline-note" role="status">{notice}</p>}
        {profile && draft && !editing && <>
          <dl className="student-profile-grid">
            <div><dt>Legal name</dt><dd>{profile.legalGivenName} {profile.legalFamilyName}</dd></div>
            <div><dt>Preferred name</dt><dd>{profile.preferredName || "Not provided"}</dd></div>
            <div><dt>Email</dt><dd>{profile.email || "Not provided"}</dd></div>
            <div><dt>Phone</dt><dd>{profile.phone || "Not provided"}</dd></div>
            <div><dt>Date of birth</dt><dd>{profile.dateOfBirth || "Not provided"}</dd></div>
            <div><dt>Record status</dt><dd>{profile.status}</dd></div>
            <div><dt>Version</dt><dd>{profile.version}</dd></div>
            <div><dt>Last updated</dt><dd><time dateTime={profile.updatedAt}>{new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(profile.updatedAt))}</time></dd></div>
          </dl>
          <div className="form-actions"><button type="button" className="btn secondary" onClick={() => { setEditing(true); setError(""); setNotice(""); }}>Edit student profile</button></div>
        </>}
        {profile && draft && editing && <form className="form-panel" onSubmit={save}>
          <div className="form-grid">
            <label>Legal given name<input required maxLength={120} value={draft.legalGivenName} onChange={event => change("legalGivenName", event.target.value)} /></label>
            <label>Legal family name<input required maxLength={120} value={draft.legalFamilyName} onChange={event => change("legalFamilyName", event.target.value)} /></label>
            <label>Preferred name<input maxLength={160} value={draft.preferredName} onChange={event => change("preferredName", event.target.value)} /></label>
            <label>Email<input type="email" maxLength={254} value={draft.email} onChange={event => change("email", event.target.value)} /></label>
            <label>Phone<input type="tel" maxLength={40} value={draft.phone} onChange={event => change("phone", event.target.value)} /></label>
            <label>Date of birth<input type="date" value={draft.dateOfBirth} onChange={event => change("dateOfBirth", event.target.value)} /></label>
          </div>
          <div className="form-actions">
            <button className="btn primary" type="submit" disabled={saving || !draft.legalGivenName.trim() || !draft.legalFamilyName.trim()}>{saving ? "Saving…" : "Save changes"}</button>
            <button type="button" className="btn secondary" disabled={saving} onClick={() => { setDraft(toDraft(profile)); setEditing(false); setError(""); }}>Cancel</button>
          </div>
          <p className="inline-note">Updates include the current profile version and a unique request ID. Concurrent changes require reloading before retry.</p>
        </form>}
      </section>
    </div>
  );
}
