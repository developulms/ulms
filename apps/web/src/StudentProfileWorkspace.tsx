import { useState, type FormEvent } from "react";
import { getActiveTenantId } from "./auth-client";
import { validateStudentProfileRecord } from "./student-profile-contract.mjs";

type Profile = {
  id: string; tenantId: string; studentId: string; version: number; status: "PENDING" | "ACTIVE" | "SUSPENDED" | "WITHDRAWN";
  legalGivenName: string; legalFamilyName: string; preferredName: string | null; email: string | null;
  phone: string | null; dateOfBirth: string | null; updatedAt: string;
};
type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;

export default function StudentProfileWorkspace({ request }: { request: ApiRequest }) {
  const [studentId, setStudentId] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [givenName, setGivenName] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [preferredName, setPreferredName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  function clearProfile() {
    setProfile(null); setGivenName(""); setFamilyName(""); setPreferredName("");
    setEmail(""); setPhone(""); setDateOfBirth(""); setMessage("");
  }
  function applyProfile(value: Profile) {
    setProfile(value); setGivenName(value.legalGivenName); setFamilyName(value.legalFamilyName);
    setPreferredName(value.preferredName ?? ""); setEmail(value.email ?? "");
    setPhone(value.phone ?? ""); setDateOfBirth(value.dateOfBirth ?? "");
  }
  async function loadProfile() {
    const id = studentId.trim();
    if (!id) { setMessage("Enter the student resource ID first."); return; }
    setBusy(true); setMessage("");
    try {
      const raw: unknown = await request("/people/students/" + encodeURIComponent(id) + "/profile");
      const value = validateStudentProfileRecord(raw, { tenantId: getActiveTenantId() ?? undefined, studentId: id }) as Profile;
      applyProfile(value); setMessage("Student profile loaded and tenant identity verified.");
    } catch {
      clearProfile();
      setMessage("Profile could not be loaded. It may not exist, or your account may not have permission to read it. You can still submit a new profile if authorized.");
    } finally { setBusy(false); }
  }
  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = studentId.trim();
    if (!id) { setMessage("Enter the student resource ID first."); return; }
    setBusy(true); setMessage("");
    try {
      const saved: unknown = await request("/people/students/" + encodeURIComponent(id) + "/profile", {
        method: "POST",
        body: JSON.stringify({
          legalGivenName: givenName, legalFamilyName: familyName,
          preferredName: preferredName || null, email: email || null, phone: phone || null,
          dateOfBirth: dateOfBirth || null, expectedVersion: profile?.version ?? 0,
          requestId: crypto.randomUUID()
        })
      });
      const value = validateStudentProfileRecord(saved, { tenantId: getActiveTenantId() ?? undefined, studentId: id }) as Profile;
      applyProfile(value); setMessage("Student profile saved and verified.");
    } catch {
      setMessage("Profile save failed. Check your permissions and student identity, then reload before retrying to resolve any version conflict.");
    } finally { setBusy(false); }
  }

  return (
    <div className="workspace-stack">
      <section className="panel">
        <p className="eyebrow">PEOPLE · PPL-001</p>
        <div className="panel-head"><div><h2>Student profiles</h2><p>Maintain identity-linked student profile information within the active institution.</p></div>
          <span className="pill"><i />Tenant-scoped records</span></div>
        <div className="inline-note">Access is permission-controlled. Academic student resource IDs are resolved through the institution’s active student identity links; profile writes are versioned and audited.</div>
      </section>
      <section className="panel">
        <div className="form-grid">
          <label>Student resource ID<input value={studentId} onChange={event => { setStudentId(event.target.value); clearProfile(); }} maxLength={128} required /></label>
          <div className="form-actions"><button type="button" className="btn secondary" disabled={busy || !studentId.trim()} onClick={loadProfile}>Load profile</button></div>
        </div>
      </section>
      <section className="panel">
        <div className="panel-head"><div><h2>{profile ? "Edit student profile" : "Create student profile"}</h2><p>{profile ? "Version " + profile.version + " · " + profile.status : "A new profile starts in pending status."}</p></div></div>
        <form className="form-grid" onSubmit={saveProfile}>
          <label>Legal given name<input value={givenName} onChange={event => setGivenName(event.target.value)} maxLength={120} required /></label>
          <label>Legal family name<input value={familyName} onChange={event => setFamilyName(event.target.value)} maxLength={120} required /></label>
          <label>Preferred name<input value={preferredName} onChange={event => setPreferredName(event.target.value)} maxLength={160} /></label>
          <label>Email<input type="email" value={email} onChange={event => setEmail(event.target.value)} maxLength={254} /></label>
          <label>Phone<input type="tel" value={phone} onChange={event => setPhone(event.target.value)} maxLength={40} /></label>
          <label>Date of birth<input type="date" value={dateOfBirth} onChange={event => setDateOfBirth(event.target.value)} /></label>
          <div className="form-actions"><button type="submit" className="btn primary" disabled={busy || !studentId.trim() || !givenName.trim() || !familyName.trim()}>{busy ? "Saving…" : profile ? "Save changes" : "Create profile"}</button></div>
        </form>
        {message && <p role="status" aria-live="polite" className="inline-note">{message}</p>}
      </section>
    </div>
  );
}
