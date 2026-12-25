import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;
type FeeLine = { code: string; label: string; amountMinor: number; frequency: "one-time" | "per-term" | "annual"; mandatory: boolean };
type FeeSchedule = {
  _id: string; name: string; description: string; currency: string;
  scope: { programId?: string; academicTermId?: string };
  effectiveFrom: string; effectiveTo: string; currentVersion: number;
  status: "draft" | "published" | "retired"; publishedAt: string | null; updatedAt: string;
};
type FeeVersion = {
  version: number; name: string; currency: string; effectiveFrom: string; effectiveTo: string;
  lines: FeeLine[]; changeNote: string; createdAt: string;
};
type FeeAudit = { action: string; version: number; actor: string; occurredAt: string; fromStatus: string | null; toStatus: string; reason: string | null };
type State = "loading" | "ready" | "denied" | "unavailable";

function isSchedule(value: unknown): value is FeeSchedule {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return typeof row._id === "string" && typeof row.name === "string" &&
    typeof row.description === "string" && typeof row.currency === "string" &&
    typeof row.effectiveFrom === "string" && Number.isFinite(Date.parse(row.effectiveFrom)) &&
    typeof row.effectiveTo === "string" && Number.isFinite(Date.parse(row.effectiveTo)) &&
    Number.isInteger(row.currentVersion) && Number(row.currentVersion) > 0 &&
    ["draft", "published", "retired"].includes(String(row.status)) &&
    typeof row.updatedAt === "string" && Number.isFinite(Date.parse(row.updatedAt)) &&
    (row.publishedAt === null || (typeof row.publishedAt === "string" && Number.isFinite(Date.parse(row.publishedAt)))) &&
    !!row.scope && typeof row.scope === "object" && !Array.isArray(row.scope);
}
function isScheduleList(value: unknown): value is { items: FeeSchedule[]; limit: number } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return Number.isInteger(row.limit) && Number(row.limit) >= 1 && Number(row.limit) <= 100 &&
    Array.isArray(row.items) && row.items.length <= Number(row.limit) && row.items.every(isSchedule);
}
function isVersions(value: unknown): value is { items: FeeVersion[]; limit: number } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return Number.isInteger(row.limit) && Number(row.limit) === 100 && Array.isArray(row.items) &&
    row.items.length <= 100 && row.items.every(item => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return false;
      const version = item as Record<string, unknown>;
      return Number.isInteger(version.version) && Number(version.version) > 0 &&
        typeof version.name === "string" && typeof version.currency === "string" &&
        typeof version.changeNote === "string" && typeof version.createdAt === "string" &&
        Number.isFinite(Date.parse(version.createdAt)) && Array.isArray(version.lines) &&
        version.lines.every(line => !!line && typeof line === "object" &&
          typeof (line as Record<string, unknown>).code === "string" &&
          typeof (line as Record<string, unknown>).label === "string" &&
          Number.isSafeInteger((line as Record<string, unknown>).amountMinor));
    });
}

function isAuditList(value: unknown): value is { items: FeeAudit[]; limit: number } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return row.limit === 100 && Array.isArray(row.items) && row.items.length <= 100 &&
    row.items.every(item => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return false;
      const audit = item as Record<string, unknown>;
      return typeof audit.action === "string" && Number.isInteger(audit.version) &&
        typeof audit.actor === "string" && typeof audit.occurredAt === "string" &&
        Number.isFinite(Date.parse(audit.occurredAt)) &&
        (audit.fromStatus === null || typeof audit.fromStatus === "string") &&
        typeof audit.toStatus === "string" && (audit.reason === null || typeof audit.reason === "string");
    });
}

const emptyLine = (): { code: string; label: string; amountMinor: string; frequency: FeeLine["frequency"]; mandatory: boolean } =>
  ({ code: "TUITION", label: "Tuition fee", amountMinor: "0", frequency: "per-term", mandatory: true });

export default function FeeScheduleWorkspace({ request }: { request: ApiRequest }) {
  const sequence = useRef(0);
  const mutation = useRef(0);
  const [items, setItems] = useState<FeeSchedule[]>([]);
  const [state, setState] = useState<State>("loading");
  const [message, setMessage] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [currency, setCurrency] = useState("EUR");
  const [programId, setProgramId] = useState("");
  const [academicTermId, setAcademicTermId] = useState("");
  const [effectiveFrom, setEffectiveFrom] = useState("");
  const [effectiveTo, setEffectiveTo] = useState("");
  const [lines, setLines] = useState([emptyLine()]);
  const [versionsFor, setVersionsFor] = useState<string | null>(null);
  const [versions, setVersions] = useState<FeeVersion[]>([]);
  const [auditFor, setAuditFor] = useState<string | null>(null);
  const [audit, setAudit] = useState<FeeAudit[]>([]);
  const [retireFor, setRetireFor] = useState<string | null>(null);
  const [retireReason, setRetireReason] = useState("");

  const load = useCallback(async () => {
    const current = ++sequence.current;
    setState("loading");
    setMessage("");
    try {
      const result: unknown = await request<unknown>("/finance/fee-schedules?status=all&limit=100");
      if (current !== sequence.current) return;
      if (!isScheduleList(result)) throw new Error("INVALID_RESPONSE");
      setItems(result.items);
      setState("ready");
    } catch (error) {
      if (current !== sequence.current) return;
      setItems([]);
      setState(error instanceof Error && error.message === "AUTH" ? "denied" : "unavailable");
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "Finance fee-schedule read permission is required."
        : "Fee schedules could not be loaded. No sample financial data is displayed.");
    }
  }, [request]);

  useEffect(() => {
    void load();
    return () => { sequence.current += 1; mutation.current += 1; };
  }, [load]);

  function resetForm() {
    setName(""); setDescription(""); setCurrency("EUR"); setProgramId(""); setAcademicTermId("");
    setEffectiveFrom(""); setEffectiveTo(""); setLines([emptyLine()]);
  }
  function changeLine(index: number, field: keyof ReturnType<typeof emptyLine>, value: string | boolean) {
    setLines(current => current.map((line, i) => {
      if (i !== index) return line;
      const updated = { ...line };
      if (field === "mandatory") updated.mandatory = Boolean(value);
      else if (field === "frequency") updated.frequency = value as FeeLine["frequency"];
      else if (field === "code") updated.code = String(value);
      else if (field === "label") updated.label = String(value);
      else if (field === "amountMinor") updated.amountMinor = String(value);
      return updated;
    }));
  }
  async function create(event: FormEvent) {
    event.preventDefault();
    const preparedLines: FeeLine[] = lines.map(line => ({
      code: line.code.trim(), label: line.label.trim(), amountMinor: Number(line.amountMinor),
      frequency: line.frequency, mandatory: line.mandatory
    }));
    if (name.trim().length < 2 || !/^[A-Z]{3}$/.test(currency) ||
        !effectiveFrom || !effectiveTo || effectiveTo < effectiveFrom ||
        preparedLines.some(line => !/^[A-Z][A-Z0-9_-]{1,23}$/.test(line.code) ||
          line.label.length < 2 || !Number.isSafeInteger(line.amountMinor) ||
          line.amountMinor < 0 || line.amountMinor > 1_000_000_000_000)) {
      setMessage("Check the schedule name, three-letter currency, date range and fee line values.");
      return;
    }
    const current = ++mutation.current;
    setSaving(true); setMessage("");
    try {
      const payload = {
        name: name.trim(), description: description.trim(), currency,
        scope: { ...(programId.trim() ? { programId: programId.trim() } : {}),
          ...(academicTermId.trim() ? { academicTermId: academicTermId.trim() } : {}) },
        effectiveFrom, effectiveTo, lines: preparedLines
      };
      const result: unknown = await request<unknown>("/finance/fee-schedules", {
        method: "POST", body: JSON.stringify(payload)
      });
      if (!isSchedule(result)) throw new Error("INVALID_RESPONSE");
      if (current !== mutation.current) return;
      setFormOpen(false); resetForm();
      await load();
      if (current === mutation.current) setMessage("Draft fee schedule created as version 1.");
    } catch (error) {
      if (current !== mutation.current) return;
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "You are not authorized to create fee schedules."
        : "Fee schedule creation failed. Check active programme and published term references, dates and unique scope.");
    } finally {
      if (current === mutation.current) setSaving(false);
    }
  }

  async function publish(item: FeeSchedule) {
    setSaving(true); setMessage("");
    try {
      await request("/finance/fee-schedules/" + encodeURIComponent(item._id) + "/publish", {
        method: "POST", body: JSON.stringify({ expectedVersion: item.currentVersion })
      });
      await load();
      setMessage("Fee schedule published.");
    } catch (error) {
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "Finance fee-schedule publish permission is required."
        : "Publication failed. Resolve overlapping effective periods or refresh the latest version.");
    } finally { setSaving(false); }
  }

  async function showVersions(item: FeeSchedule) {
    setVersionsFor(item._id); setVersions([]); setMessage("");
    try {
      const result: unknown = await request<unknown>("/finance/fee-schedules/" + encodeURIComponent(item._id) + "/versions");
      if (!isVersions(result)) throw new Error("INVALID_RESPONSE");
      setVersions(result.items);
    } catch {
      setMessage("Version history could not be loaded or is not permitted.");
    }
  }

  async function showAudit(item: FeeSchedule) {
    setAuditFor(item._id); setAudit([]); setMessage("");
    try {
      const result: unknown = await request<unknown>("/finance/fee-schedules/" + encodeURIComponent(item._id) + "/audit");
      if (!isAuditList(result)) throw new Error("INVALID_RESPONSE");
      setAudit(result.items);
    } catch {
      setMessage("Audit history could not be loaded or is not permitted.");
    }
  }

  async function retire(item: FeeSchedule) {
    if (!retireReason.trim()) { setMessage("A retirement reason is required."); return; }
    setSaving(true); setMessage("");
    try {
      await request("/finance/fee-schedules/" + encodeURIComponent(item._id) + "/retire", {
        method: "POST", body: JSON.stringify({ expectedVersion: item.currentVersion, reason: retireReason.trim() })
      });
      setRetireFor(null); setRetireReason("");
      await load();
      setMessage("Fee schedule retired and its academic-term dependency released.");
    } catch (error) {
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "Finance fee-schedule retirement permission is required."
        : "Retirement failed. Refresh the schedule and verify its current status.");
    } finally { setSaving(false); }
  }

  return <section className="panel">
    <div className="panel-head">
      <div><p className="eyebrow">FINANCE · FEES & PRICING</p><h2>Fee schedules</h2>
        <p>Manage versioned fee schedules by institution, academic programme and published term. Amounts are stored in currency minor units.</p></div>
      <div className="workspace-actions">
        <button type="button" className="btn secondary" onClick={() => void load()} disabled={saving}>↻ Refresh</button>
        <button type="button" className="btn primary" onClick={() => { resetForm(); setFormOpen(true); }} disabled={saving}>＋ New draft</button>
      </div>
    </div>
    {message && <p className="alert" role="status">{message}</p>}
    {formOpen && <form className="form-panel" onSubmit={create}>
      <div className="panel-head"><div><h3>Create fee schedule draft</h3><p>Publishing is a separate permissioned action. Published versions are immutable.</p></div>
        <button type="button" className="btn secondary" onClick={() => setFormOpen(false)} disabled={saving}>Cancel</button></div>
      <div className="form-grid">
        <label>Schedule name<input required minLength={2} maxLength={160} value={name} onChange={event => setName(event.target.value)} /></label>
        <label>Currency code<input required minLength={3} maxLength={3} pattern="[A-Z]{3}" value={currency} onChange={event => setCurrency(event.target.value.toUpperCase())} /></label>
        <label>Academic programme ID (optional)<input value={programId} onChange={event => setProgramId(event.target.value)} placeholder="Active programme resource ID" /></label>
        <label>Academic term reference (optional)<input value={academicTermId} onChange={event => setAcademicTermId(event.target.value)} placeholder="calendar-id:TERM_CODE" /></label>
        <label>Effective from<input required type="date" value={effectiveFrom} onChange={event => setEffectiveFrom(event.target.value)} /></label>
        <label>Effective to<input required type="date" value={effectiveTo} onChange={event => setEffectiveTo(event.target.value)} /></label>
      </div>
      <label>Description<textarea rows={2} maxLength={2000} value={description} onChange={event => setDescription(event.target.value)} /></label>
      <div className="panel-head"><div><h3>Fee lines</h3><p>Amounts are integer minor units, never floating-point currency values.</p></div>
        <button type="button" className="btn secondary" onClick={() => setLines(current => current.length < 50 ? [...current, { ...emptyLine(), code: "FEE_" + (current.length + 1), label: "" }] : current)} disabled={lines.length >= 50}>＋ Add line</button></div>
      {lines.map((line, index) => <div className="form-grid" key={index}>
        <label>Code<input required maxLength={24} value={line.code} onChange={event => changeLine(index, "code", event.target.value.toUpperCase())} /></label>
        <label>Label<input required maxLength={120} value={line.label} onChange={event => changeLine(index, "label", event.target.value)} /></label>
        <label>Amount (minor units)<input required type="number" min={0} step={1} value={line.amountMinor} onChange={event => changeLine(index, "amountMinor", event.target.value)} /></label>
        <label>Frequency<select value={line.frequency} onChange={event => changeLine(index, "frequency", event.target.value)}>
          <option value="one-time">One-time</option><option value="per-term">Per term</option><option value="annual">Annual</option>
        </select></label>
        <label><input type="checkbox" checked={line.mandatory} onChange={event => changeLine(index, "mandatory", event.target.checked)} /> Mandatory fee</label>
        {lines.length > 1 && <button type="button" className="btn secondary" onClick={() => setLines(current => current.filter((_, i) => i !== index))}>Remove line</button>}
      </div>)}
      <button type="submit" className="btn primary" disabled={saving}>{saving ? "Saving…" : "Create draft version 1"}</button>
    </form>}
    {state === "loading" ? <p role="status">Loading tenant fee schedules…</p> :
      state !== "ready" ? <div className="empty"><p>{state === "denied" ? "Finance schedule access required." : "Fee schedule data unavailable."}</p></div> :
      <div className="table-scroll"><table><thead><tr><th>Schedule</th><th>Scope</th><th>Effective period</th><th>Version</th><th>Status</th><th>Actions</th></tr></thead><tbody>
        {items.map(item => <tr key={item._id}>
          <td><strong>{item.name}</strong><p>{item.currency} · {item.description}</p></td>
          <td>{item.scope.programId || "Institution"}{item.scope.academicTermId ? " · " + item.scope.academicTermId : ""}</td>
          <td>{item.effectiveFrom.slice(0, 10)} – {item.effectiveTo.slice(0, 10)}</td>
          <td>v{item.currentVersion}</td><td>{item.status}</td>
          <td><div className="workspace-actions">
            <button type="button" className="btn secondary" onClick={() => void showVersions(item)} disabled={saving}>Versions</button>
            <button type="button" className="btn secondary" onClick={() => void showAudit(item)} disabled={saving}>Audit</button>
            {item.status === "draft" && <button type="button" className="btn primary" onClick={() => void publish(item)} disabled={saving}>Publish</button>}
            {item.status === "published" && <button type="button" className="btn secondary" onClick={() => { setRetireFor(item._id); setRetireReason(""); }} disabled={saving}>Retire</button>}
          </div></td>
        </tr>)}
        {items.length === 0 && <tr><td colSpan={6}>No fee schedules have been created for this tenant.</td></tr>}
      </tbody></table></div>}
    {versionsFor && <div className="form-panel"><div className="panel-head"><h3>Immutable version history</h3>
      <button type="button" className="btn secondary" onClick={() => setVersionsFor(null)}>Close</button></div>
      {versions.length === 0 ? <p>No versions are available.</p> : versions.map(version => <article key={version.version}>
        <strong>Version {version.version} · {version.name}</strong><p>{version.changeNote} · {version.currency}</p>
        <ul>{version.lines.map(line => <li key={line.code}>{line.code} — {line.label}: {line.amountMinor} minor units ({line.frequency})</li>)}</ul>
      </article>)}
    </div>}
    {auditFor && <div className="form-panel"><div className="panel-head"><h3>Append-only audit history</h3>
      <button type="button" className="btn secondary" onClick={() => setAuditFor(null)}>Close</button></div>
      {audit.length === 0 ? <p>No audit events are available.</p> : <ul>{audit.map((entry, index) =>
        <li key={entry.action + ":" + entry.version + ":" + index}>
          <strong>{entry.action}</strong> · v{entry.version} · {entry.fromStatus ?? "new"} → {entry.toStatus}
          <p>{entry.actor} · {new Date(entry.occurredAt).toLocaleString()}{entry.reason ? " · " + entry.reason : ""}</p>
        </li>)}</ul>}
    </div>}
    {retireFor && <form className="form-panel" onSubmit={event => { event.preventDefault(); const item = items.find(row => row._id === retireFor); if (item) void retire(item); }}>
      <h3>Retire fee schedule</h3><label>Reason<input required minLength={2} maxLength={300} value={retireReason} onChange={event => setRetireReason(event.target.value)} /></label>
      <div className="workspace-actions"><button type="button" className="btn secondary" onClick={() => setRetireFor(null)}>Cancel</button>
        <button type="submit" className="btn primary" disabled={saving}>Confirm retirement</button></div>
    </form>}
  </section>;
}
