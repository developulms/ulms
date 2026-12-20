import { useEffect, useState } from "react";
import { getActiveTenantId } from "./auth-client";

type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;
type StudentProfile = {
  id: string; tenantId: string; studentId: string; version: number;
  status: "PENDING" | "ACTIVE" | "SUSPENDED" | "WITHDRAWN";
  legalGivenName: string; legalFamilyName: string; preferredName: string | null;
  email: string | null; phone: string | null; dateOfBirth: string | null; updatedAt: string;
};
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
    (item.dateOfBirth === null || (typeof item.dateOfBirth === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item.dateOfBirth))) &&
    typeof item.updatedAt === "string" && Number.isFinite(Date.parse(item.updatedAt));
}

export default function StudentProfileWorkspace({ request }: { request: ApiRequest }) {
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const expectedTenantId = getActiveTenantId();
    if (!expectedTenantId) {
      setError("Select an active institution before viewing your student profile.");
      setLoading(false);
      return () => { active = false; };
    }
    request<unknown>("/people/students/me/profile")
      .then(value => {
        if (!active) return;
        if (!isProfile(value, expectedTenantId)) throw new Error("The student profile response did not match the active tenant contract.");
        setProfile(value);
      })
      .catch(() => {
        if (!active) return;
        setProfile(null);
        setError("Your profile is not available in this institution or your account does not have permission to view it.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [request]);

  return (
    <section className="workspace-shortcut-section" aria-label="Student profile">
      <div className="panel-head">
        <div>
          <h2>My student profile</h2>
          <p>Personal and identity details associated with your active institution.</p>
        </div>
        {profile ? <span className="status-badge">{profile.status}</span> : null}
      </div>
      {loading ? <p role="status">Loading your profile…</p> :
        error ? <p className="inline-note" role="status">{error}</p> :
        profile ? (
          <dl className="student-profile-grid">
            <div><dt>Legal name</dt><dd>{profile.legalGivenName} {profile.legalFamilyName}</dd></div>
            <div><dt>Preferred name</dt><dd>{profile.preferredName || "Not provided"}</dd></div>
            <div><dt>Email</dt><dd>{profile.email || "Not provided"}</dd></div>
            <div><dt>Phone</dt><dd>{profile.phone || "Not provided"}</dd></div>
            <div><dt>Date of birth</dt><dd>{profile.dateOfBirth || "Not provided"}</dd></div>
            <div><dt>Profile version</dt><dd>{profile.version}</dd></div>
          </dl>
        ) : null}
    </section>
  );
}
