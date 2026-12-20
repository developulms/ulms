import { useEffect, useState, type FormEvent } from "react";
import { getActiveTenantId } from "./auth-client";

type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;
type StudentProfile = {
  id: string; tenantId: string; studentId: string; version: number;
  status: "PENDING" | "ACTIVE" | "SUSPENDED" | "WITHDRAWN";
  legalGivenName: string; legalFamilyName: string; preferredName: string | null;
  email: string | null; phone: string | null; dateOfBirth: string | null; updatedAt: string;
};
type ProfileDraft = {
  legalGivenName: string; legalFamilyName: string; preferredName: string;
  email: string; phone: string; dateOfBirth: string;
};
function draftFrom(profile: StudentProfile): ProfileDraft {
  return {
    legalGivenName: profile.legalGivenName,
    legalFamilyName: profile.legalFamilyName,
    preferredName: profile.preferredName ?? "",
    email: profile.email ?? "",
    phone: profile.phone ?? "",
    dateOfBirth: profile.dateOfBirth ?? ""
  };
}
function isProfile(value: unknown, expectedTenantId: string): value is StudentProfile {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return typeof item.id === "string" && item.tenantId === expectedTenantId &&
    typeof item.studentId === "string" && Number.isSafeInteger(item.version) && Number(item.version) > 0 &&
    ["PENDING", "ACTIVE", "SUSPENDED", "WITHDRAWN"].includes(String(item.status)) &&
    typeof item.legalGivenName === "string" && typeof item.legalFamilyName === "string" &&
    (item.preferredName === null || typeof item.preferredName === "string") &&
    (item.email === null || typeof item.email === "string") &&
    (item.phone === null || typeof item.phone === "string") &&
    (item.dateOfBirth === null || (typeof item.dateOfBirth === "string" && /^\\d{4}-\\d{2}-\\d{2}$/.test(item.dateOfBirth))) &&
    typeof item.updatedAt === "string" && Number.isFinite(Date.parse(item.updatedAt));
}

export default function StudentProfileWorkspace({ request }: { request: ApiRequest }) {
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [draft, setDraft] = useState<ProfileDraft | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setNotice("");
    setEditing(false);
    const expectedTenantId = getActiveTenantId();
    if (!expectedTenantId) {
      setProfile(null);
      setDraft(null);
      setError("Select an active institution before viewing your student profile.");
      setLoading(false);
      return () => { active = false; };
    }
    request<unknown>("/people/students/me/profile")
      .then(value => {
        if (!active) return;
        if (!isProfile(value, expectedTenantId)) throw new Error("The student profile response did not match the active tenant contract.");
        setProfile(value);
        setDraft(draftFrom(value));
      })
      .catch(() => {
        if (!active) return;
        setProfile(null);
        setDraft(null);
        setError("Your profile is not available in this institution or your account does not have permission to view it.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [request]);

  function change<K extends keyof ProfileDraft>(key: K, value: ProfileDraft[K]) {
    setDraft(current => current ? { ...current, [key]: value } : current);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile || !draft) return;
    const expectedTenantId = getActiveTenantId();
    if (!expectedTenantId || expectedTenantId !== profile.tenantId) {
      setError("The active institution changed. Reload the profile before saving.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const value = await request<unknown>("/people/students/me/profile", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...draft,
          requestId: crypto.randomUUID(),
          expectedVersion: profile.version
        })
      });
      if (!isProfile(value, expectedTenantId)) throw new Error("The updated profile response did not match the active tenant contract.");
      setProfile(value);
      setDraft(draftFrom(value));
      setEditing(false);
      setNotice("Your profile has been updated.");
    } catch {
      setError("The profile could not be saved. Your access may not include self-service editing, or the record may have changed. Reload and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="workspace-shortcut-section" aria-label="Student profile">
      <div className="panel-head">
        <div>
          <h2>My student profile</h2>
          <p>Personal and identity details associated with your active institution.</p>
        </div>
        {profile ? <span className="status-badge">{profile.status}</span> : null}
      </div>
      {error ? <p className="inline-note" role="alert">{error}</p> : null}
      {notice ? <p className="inline-note" role="status">{notice}</p> : null}
      {loading ? <p role="status">Loading your profile…</p> :
        profile && draft ? (
          <>
            {!editing ? (
              <>
                <dl className="student-profile-grid">
                  <div><dt>Legal name</dt><dd>{profile.legalGivenName} {profile.legalFamilyName}</dd></div>
                  <div><dt>Preferred name</dt><dd>{profile.preferredName || "Not provided"}</dd></div>
                  <div><dt>Email</dt><dd>{profile.email || "Not provided"}</dd></div>
                  <div><dt>Phone</dt><dd>{profile.phone || "Not provided"}</dd></div>
                  <div><dt>Date of birth</dt><dd>{profile.dateOfBirth || "Not provided"}</dd></div>
                  <div><dt>Profile version</dt><dd>{profile.version}</dd></div>
                </dl>
                <div className="form-actions">
                  <button className="btn secondary" type="button" onClick={() => { setDraft(draftFrom(profile)); setEditing(true); setError(""); setNotice(""); }}>
                    Edit my details
                  </button>
                </div>
              </>
            ) : (
              <form className="form-panel" onSubmit={save}>
                <div className="form-grid">
                  <label>Legal given name<input required maxLength={120} value={draft.legalGivenName} onChange={event => change("legalGivenName", event.target.value)} /></label>
                  <label>Legal family name<input required maxLength={120} value={draft.legalFamilyName} onChange={event => change("legalFamilyName", event.target.value)} /></label>
                  <label>Preferred name<input maxLength={160} value={draft.preferredName} onChange={event => change("preferredName", event.target.value)} /></label>
                  <label>Email<input type="email" maxLength={254} value={draft.email} onChange={event => change("email", event.target.value)} /></label>
                  <label>Phone<input type="tel" maxLength={40} value={draft.phone} onChange={event => change("phone", event.target.value)} /></label>
                  <label>Date of birth<input type="date" value={draft.dateOfBirth} onChange={event => change("dateOfBirth", event.target.value)} /></label>
                </div>
                <div className="form-actions">
                  <button className="btn primary" type="submit" disabled={saving || !draft.legalGivenName.trim() || !draft.legalFamilyName.trim()}>
                    {saving ? "Saving…" : "Save changes"}
                  </button>
                  <button className="btn secondary" type="button" disabled={saving} onClick={() => { setDraft(draftFrom(profile)); setEditing(false); setError(""); }}>
                    Cancel
                  </button>
                </div>
                <p className="inline-note">Changes are saved against the current profile version. If another authorized user updates the record first, reload before trying again.</p>
              </form>
            )}
          </>
        ) : null}
    </section>
  );
}
