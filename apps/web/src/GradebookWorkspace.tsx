import { useRef, useState, type FormEvent } from "react";

type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;
type Assessment = {
  _id: string;
  courseOfferingId: string;
  name: string;
  description?: string;
  maxScore: number;
  weightPercentage: number;
  dueAt?: string;
  status: "draft" | "open" | "submitted" | "approved" | "rejected" | "published";
  createdAt: string;
  updatedAt: string;
};
type ListResponse = { items: Assessment[]; limit: number };

const ASSESSMENT_STATUSES = new Set(["draft", "open", "submitted", "approved", "rejected", "published"]);

function isAssessmentList(value: unknown, offeringId: string): value is ListResponse {
  if (!value || typeof value !== "object") return false;
  const page = value as Record<string, unknown>;
  if (!Array.isArray(page.items) || page.items.length > 100 ||
      typeof page.limit !== "number" || !Number.isInteger(page.limit) ||
      page.limit < page.items.length || page.limit > 100) return false;
  const ids = new Set<string>();
  return page.items.every(raw => {
    if (!raw || typeof raw !== "object") return false;
    const item = raw as Record<string, unknown>;
    if (typeof item._id !== "string" || !item._id.trim() || item._id.length > 128 ||
        ids.has(item._id) || typeof item.courseOfferingId !== "string" ||
        item.courseOfferingId !== offeringId ||
        typeof item.name !== "string" || !item.name.trim() || item.name.length > 160 ||
        (item.description !== undefined && (typeof item.description !== "string" || item.description.length > 2000)) ||
        typeof item.maxScore !== "number" || !Number.isFinite(item.maxScore) || item.maxScore <= 0 ||
        typeof item.weightPercentage !== "number" || !Number.isFinite(item.weightPercentage) ||
        item.weightPercentage < 0 || item.weightPercentage > 100 ||
        (item.dueAt !== undefined && (typeof item.dueAt !== "string" || !Number.isFinite(Date.parse(item.dueAt)))) ||
        typeof item.status !== "string" || !ASSESSMENT_STATUSES.has(item.status) ||
        typeof item.createdAt !== "string" || !Number.isFinite(Date.parse(item.createdAt)) ||
        typeof item.updatedAt !== "string" || !Number.isFinite(Date.parse(item.updatedAt))) return false;
    ids.add(item._id);
    return true;
  });
}

export default function GradebookWorkspace({ request }: { request: ApiRequest }) {
  const loadSequence = useRef(0);
  const [offeringId, setOfferingId] = useState("");
  const [loadedOffering, setLoadedOffering] = useState("");
  const [items, setItems] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [maxScore, setMaxScore] = useState("100");
  const [weight, setWeight] = useState("");
  const [dueAt, setDueAt] = useState("");

  const totalWeight = items.reduce((sum, item) => sum + item.weightPercentage, 0);
  const remainingWeight = Math.max(0, 100 - totalWeight);
  const canOpen = Math.abs(totalWeight - 100) <= 0.000001 && items.some(item => item.status === "draft");
  const definitionsLocked = items.some(item => item.status !== "draft");

  async function loadAssessments(id = offeringId): Promise<boolean> {
    const normalized = id.trim();
    if (!normalized) {
      setMessage("Enter an active course offering identifier first.");
      return false;
    }
    const sequence = ++loadSequence.current;
    setLoading(true);
    setMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/offerings/" + encodeURIComponent(normalized) + "/assessments"
      );
      if (sequence !== loadSequence.current) return false;
      if (!isAssessmentList(result, normalized)) throw new Error("INVALID_RESPONSE");
      setItems(result.items);
      setLoadedOffering(normalized);
      setOfferingId(normalized);
      return true;
    } catch (error) {
      if (sequence !== loadSequence.current) return false;
      setItems([]);
      setLoadedOffering("");
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "Your session or Gradebook read permission is missing. Sign in again or contact your institution administrator."
        : error instanceof Error && error.message === "INVALID_RESPONSE"
          ? "The Gradebook returned an invalid or mismatched response. The records were rejected and not displayed."
          : "The active course offering could not be loaded. Confirm the identifier, tenant and API availability.");
      return false;
    } finally {
      if (sequence === loadSequence.current) setLoading(false);
    }
  }

  async function createAssessment(event: FormEvent) {
    event.preventDefault();
    if (!loadedOffering) {
      setMessage("Load an active course offering before creating an assessment.");
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      await request<Assessment>(
        "/academic/gradebook/offerings/" + encodeURIComponent(loadedOffering) + "/assessments",
        {
          method: "POST",
          body: JSON.stringify({
            name,
            description: description || undefined,
            maxScore: Number(maxScore),
            weightPercentage: Number(weight),
            ...(dueAt ? { dueAt: new Date(dueAt).toISOString() } : {})
          })
        }
      );
      setName("");
      setDescription("");
      setWeight("");
      setDueAt("");
      const refreshed = await loadAssessments(loadedOffering);
      setMessage(refreshed ? "Draft assessment created." : "Draft assessment was created, but the register could not be refreshed. Use Refresh before continuing.");
    } catch (error) {
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "You do not have permission to create assessments for this course offering."
        : error instanceof Error && error.message === "API"
          ? "Assessment was rejected. Check the course weight budget, values and offering status."
          : "Assessment creation failed. Check the values and retry.");
    } finally {
      setSaving(false);
    }
  }

  async function openAssessment(assessment: Assessment) {
    if (!loadedOffering || assessment.status !== "draft") return;
    if (!window.confirm("Open " + assessment.name + "? The course offering's assessment weights must total exactly 100%.")) return;
    setSaving(true);
    setMessage("");
    try {
      await request(
        "/academic/gradebook/offerings/" + encodeURIComponent(loadedOffering) +
          "/assessments/" + encodeURIComponent(assessment._id) + "/open",
        { method: "POST" }
      );
      const refreshed = await loadAssessments(loadedOffering);
      setMessage(refreshed ? "Assessment opened." : "Assessment was opened, but the register could not be refreshed. Use Refresh before continuing.");
    } catch (error) {
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "You do not have permission to open this assessment."
        : "Assessment could not be opened. Confirm the total assessment weight is exactly 100% and refresh the course offering.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="workspace-stack">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Course offering</h2>
            <p>Gradebook records are loaded only for an active offering in your selected tenant.</p>
          </div>
          {loadedOffering && <span className="pill green"><i />Offering loaded</span>}
        </div>
        <div className="offering-lookup">
          <label htmlFor="gradebook-offering">Active course offering ID</label>
          <div className="offering-lookup-row">
            <input id="gradebook-offering" value={offeringId} onChange={event => {
              const nextOfferingId = event.target.value;
              if (nextOfferingId !== offeringId) {
                loadSequence.current += 1;
                setLoading(false);
                setItems([]);
                setLoadedOffering("");
                setMessage("");
              }
              setOfferingId(nextOfferingId);
            }} disabled={saving} placeholder="Enter an existing course offering ID" maxLength={128}/>
            <button type="button" className="btn primary" disabled={loading || !offeringId.trim()} onClick={() => void loadAssessments()}>
              {loading ? "Loading…" : "Load offering"}
            </button>
          </div>
          <p className="form-hint">The course-offering lifecycle and selector are not yet connected. The API verifies that the offering exists, is active and belongs to your current tenant.</p>
        </div>
      </section>

      {message && <div className="alert" role="status">{message}</div>}

      {loadedOffering && <>
        <section className="gradebook-metrics">
          <article className="panel metric-card"><span>ASSESSMENTS</span><strong>{items.length}</strong><small>Maximum 100 per offering</small></article>
          <article className="panel metric-card"><span>WEIGHT ALLOCATED</span><strong>{totalWeight.toFixed(2)}%</strong><small>{remainingWeight.toFixed(2)}% remaining</small></article>
          <article className="panel metric-card"><span>WEIGHT CHECK</span><strong>{Math.abs(totalWeight - 100) <= 0.000001 ? "Complete" : "Incomplete"}</strong><small>Opening requires exactly 100%</small></article>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Create assessment</h2>
              <p>{definitionsLocked ? "Assessment definitions are locked because an assessment has been opened." : "New assessments begin in draft status. The combined weight cannot exceed 100%."}</p>
            </div>
          </div>
          <form onSubmit={createAssessment}>
            <div className="form-grid">
              <label>Assessment name<input required minLength={1} maxLength={160} value={name} onChange={event => setName(event.target.value)} placeholder="Final examination"/></label>
              <label>Maximum score<input required type="number" min="0.000001" step="any" value={maxScore} onChange={event => setMaxScore(event.target.value)}/></label>
              <label>Weight percentage<input required type="number" min="0" max={remainingWeight} step="0.01" value={weight} onChange={event => setWeight(event.target.value)} placeholder={remainingWeight.toFixed(2)}/></label>
              <label>Due date and time (optional)<input type="datetime-local" value={dueAt} onChange={event => setDueAt(event.target.value)}/></label>
              <label className="wide-field">Description (optional)<input maxLength={2000} value={description} onChange={event => setDescription(event.target.value)} placeholder="Assessment scope and instructions"/></label>
            </div>
            <div className="form-actions"><button className="btn primary" disabled={saving || definitionsLocked || !name.trim() || !weight || Number(weight) > remainingWeight}>{saving ? "Saving…" : "Create draft assessment"}</button></div>
          </form>
        </section>

        <section className="panel table-panel">
          <div className="panel-head">
            <div><h2>Assessment register</h2><p>{items.length} assessment{items.length === 1 ? "" : "s"} · course offering {loadedOffering}</p></div>
            <button type="button" className="btn secondary" onClick={() => void loadAssessments(loadedOffering)} disabled={loading || saving}>Refresh</button>
          </div>
          {loading ? <div className="loading">Loading assessments…</div> : items.length === 0 ? (
            <div className="empty"><span>✓</span><h3>No assessments yet</h3><p>Create the first assessment for this active course offering.</p></div>
          ) : (
            <div className="table-scroll">
              <table>
                <thead><tr><th>Assessment</th><th>Maximum score</th><th>Weight</th><th>Due</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>{items.map(item => <tr key={item._id}>
                  <td><b>{item.name}</b><small>{item.description || item._id}</small></td>
                  <td>{item.maxScore}</td>
                  <td>{item.weightPercentage.toFixed(2)}%</td>
                  <td>{item.dueAt ? new Date(item.dueAt).toLocaleString() : "—"}</td>
                  <td><span className={"pill " + (item.status === "open" ? "green" : item.status === "rejected" ? "red" : "neutral")}><i/>{item.status}</span></td>
                  <td>{item.status === "draft" ? <button type="button" className="text-button" disabled={saving || !canOpen} onClick={() => void openAssessment(item)}>Open</button> : "—"}</td>
                </tr>)}</tbody>
              </table>
            </div>
          )}
        </section>
        <div className="inline-note"><b>Lifecycle boundary:</b> this workspace currently supports assessment definition and opening only. Roster validation, score entry, submission, moderation, grading schemes, results snapshots and student result release are not yet connected.</div>
      </>}
    </div>
  );
}
