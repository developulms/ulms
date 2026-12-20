import { useCallback, useEffect, useRef, useState } from "react";
import { isLearningAssignmentList, type LearningAssignment } from "./learning-contract.mjs";
import { parseActiveLearningOfferings } from "./learning-offerings.mjs";

type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;
type Grade = {
  _id: string; submissionId: string; studentResourceId: string; score: number; maximumPoints: number;
  percentage: number; outcome: "pass" | "not_pass"; feedback: string; gradedBy: string; gradedAt: string;
};
type GradeRow = {
  submissionId: string; studentResourceId: string; responseText: string;
  submissionStatus: "submitted" | "reviewed" | "returned"; attempt: number;
  submittedAt: string; updatedAt: string; grade: Grade | null;
};
type Gradebook = {
  assignment: { _id: string; title: string; courseOfferingId: string; status: string };
  scheme: { _id: string; maximumPoints: number; passPercentage: number } | null;
  items: GradeRow[];
  summary: { submissions: number; graded: number; awaitingGrade: number; averagePercentage: number | null };
  limit: number;
};

function isGrade(value: unknown): value is Grade {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return typeof item._id === "string" && typeof item.submissionId === "string" &&
    typeof item.studentResourceId === "string" && typeof item.score === "number" &&
    typeof item.maximumPoints === "number" && typeof item.percentage === "number" &&
    (item.outcome === "pass" || item.outcome === "not_pass") && typeof item.feedback === "string" &&
    typeof item.gradedBy === "string" && typeof item.gradedAt === "string" && Number.isFinite(Date.parse(item.gradedAt));
}

function isGradebook(value: unknown): value is Gradebook {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  if (!item.assignment || typeof item.assignment !== "object" || !Array.isArray(item.items) ||
      !item.summary || typeof item.summary !== "object" || !Number.isInteger(item.limit)) return false;
  const assignment = item.assignment as Record<string, unknown>;
  const summary = item.summary as Record<string, unknown>;
  const scheme = item.scheme;
  const validScheme = scheme === null || (!!scheme && typeof scheme === "object" &&
    typeof (scheme as Record<string, unknown>).maximumPoints === "number" &&
    typeof (scheme as Record<string, unknown>).passPercentage === "number");
  return typeof assignment._id === "string" && typeof assignment.title === "string" &&
    typeof assignment.courseOfferingId === "string" && typeof assignment.status === "string" && validScheme &&
    item.items.length <= 200 && item.items.every(row => {
      if (!row || typeof row !== "object" || Array.isArray(row)) return false;
      const entry = row as Record<string, unknown>;
      return typeof entry.submissionId === "string" && typeof entry.studentResourceId === "string" &&
        typeof entry.responseText === "string" && ["submitted", "reviewed", "returned"].includes(String(entry.submissionStatus)) &&
        Number.isInteger(entry.attempt) && typeof entry.submittedAt === "string" &&
        typeof entry.updatedAt === "string" && (entry.grade === null || isGrade(entry.grade));
    }) && Number.isInteger(summary.submissions) && Number.isInteger(summary.graded) &&
    Number.isInteger(summary.awaitingGrade) &&
    (summary.averagePercentage === null || typeof summary.averagePercentage === "number");
}

export default function LearningGradebookWorkspace({ request }: { request: ApiRequest }) {
  const offeringSequence = useRef(0);
  const assignmentSequence = useRef(0);
  const gradebookSequence = useRef(0);
  const mutation = useRef(0);
  const [offerings, setOfferings] = useState<Array<{ _id: string; tenantId: string; code?: string; title?: string; academicTermId?: string; status: string }>>([]);
  const [offeringState, setOfferingState] = useState<"loading" | "ready" | "unavailable">("loading");
  const [offeringId, setOfferingId] = useState("");
  const [assignments, setAssignments] = useState<LearningAssignment[]>([]);
  const [assignmentId, setAssignmentId] = useState("");
  const [gradebook, setGradebook] = useState<Gradebook | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [maximumPoints, setMaximumPoints] = useState("100");
  const [passPercentage, setPassPercentage] = useState("50");
  const [scores, setScores] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<Record<string, string>>({});

  const loadOfferings = useCallback(async () => {
    const current = ++offeringSequence.current;
    setOfferingState("loading");
    try {
      const result: unknown = await request("/academic/course-offerings?status=active&limit=100");
      if (current !== offeringSequence.current) return;
      const parsed = parseActiveLearningOfferings(result);
      if (!parsed.valid) throw new Error("INVALID_RESPONSE");
      setOfferings(parsed.items);
      setOfferingState("ready");
      setOfferingId(previous => parsed.items.some(item => item._id === previous) ? previous : parsed.items[0]?._id ?? "");
    } catch {
      if (current !== offeringSequence.current) return;
      setOfferings([]); setOfferingId(""); setOfferingState("unavailable");
      setMessage("Active course offerings could not be verified. No sample courses are displayed.");
    }
  }, [request]);

  useEffect(() => {
    void loadOfferings();
    return () => {
      offeringSequence.current += 1; assignmentSequence.current += 1;
      gradebookSequence.current += 1; mutation.current += 1;
    };
  }, [loadOfferings]);

  const loadAssignments = useCallback(async () => {
    const current = ++assignmentSequence.current;
    if (!offeringId) { setAssignments([]); setAssignmentId(""); setGradebook(null); return; }
    setLoading(true); setMessage("");
    try {
      const result: unknown = await request("/learning/assignments?courseOfferingId=" + encodeURIComponent(offeringId));
      if (current !== assignmentSequence.current) return;
      if (!isLearningAssignmentList(result) || result.items.some(item => item.courseOfferingId !== offeringId)) throw new Error("INVALID_RESPONSE");
      setAssignments(result.items);
      setAssignmentId(previous => result.items.some(item => item._id === previous) ? previous : "");
      setGradebook(null);
    } catch (error) {
      if (current !== assignmentSequence.current) return;
      setAssignments([]); setAssignmentId(""); setGradebook(null);
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "Learning assignment read permission is required."
        : "Assignments for this offering could not be loaded.");
    } finally { if (current === assignmentSequence.current) setLoading(false); }
  }, [request, offeringId]);

  useEffect(() => { void loadAssignments(); }, [loadAssignments]);

  const loadGradebook = useCallback(async () => {
    const current = ++gradebookSequence.current;
    if (!assignmentId) { setGradebook(null); return; }
    setLoading(true); setMessage("");
    try {
      const result: unknown = await request("/learning/assignments/" + encodeURIComponent(assignmentId) + "/gradebook");
      if (current !== gradebookSequence.current) return;
      if (!isGradebook(result) || result.assignment._id !== assignmentId) throw new Error("INVALID_RESPONSE");
      setGradebook(result);
      setScores(Object.fromEntries(result.items.filter(row => !row.grade).map(row => [row.submissionId, ""])));
      setFeedback(Object.fromEntries(result.items.filter(row => !row.grade).map(row => [row.submissionId, ""])));
    } catch (error) {
      if (current !== gradebookSequence.current) return;
      setGradebook(null);
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "Learning gradebook read permission is required."
        : "The selected assignment gradebook could not be loaded.");
    } finally { if (current === gradebookSequence.current) setLoading(false); }
  }, [request, assignmentId]);

  useEffect(() => { void loadGradebook(); }, [loadGradebook]);

  async function createScheme() {
    if (!assignmentId) return;
    const maximum = Number(maximumPoints), pass = Number(passPercentage);
    if (!Number.isFinite(maximum) || maximum < 1 || maximum > 100000 || !Number.isFinite(pass) || pass < 0 || pass > 100) {
      setMessage("Maximum points must be 1–100,000 and pass percentage 0–100.");
      return;
    }
    const current = ++mutation.current; setSaving(true); setMessage("");
    try {
      await request("/learning/assignments/" + encodeURIComponent(assignmentId) + "/gradebook/scheme", {
        method: "PUT", body: JSON.stringify({ maximumPoints: maximum, passPercentage: pass })
      });
      if (current !== mutation.current) return;
      await loadGradebook();
      setMessage("Grading rules saved. The maximum score and pass threshold are immutable for this assignment.");
    } catch (error) {
      if (current !== mutation.current) return;
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "You are not authorized to configure grading rules."
        : "Grading rules could not be saved. They may already exist; reload the gradebook.");
    } finally { if (current === mutation.current) setSaving(false); }
  }

  async function grade(row: GradeRow) {
    if (!assignmentId || !gradebook?.scheme) return;
    const score = Number(scores[row.submissionId]);
    const note = feedback[row.submissionId] ?? "";
    if (!Number.isFinite(score) || score < 0 || score > gradebook.scheme.maximumPoints || !note.trim()) {
      setMessage("Enter a score within the configured maximum and provide feedback.");
      return;
    }
    const current = ++mutation.current; setSaving(true); setMessage("");
    try {
      await request("/learning/assignments/" + encodeURIComponent(assignmentId) + "/submissions/" +
        encodeURIComponent(row.submissionId) + "/grade", {
          method: "POST",
          body: JSON.stringify({ score, feedback: note, expectedUpdatedAt: row.updatedAt })
        });
      if (current !== mutation.current) return;
      await loadGradebook();
      setMessage("Submission graded. The grade is immutable in this workflow and has been recorded in the audit outbox.");
    } catch (error) {
      if (current !== mutation.current) return;
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "You are not authorized to grade this submission."
        : "Grade was not saved. The submission may have changed or already been graded; refresh before retrying.");
    } finally { if (current === mutation.current) setSaving(false); }
  }

  return <div className="workspace-stack">
    <section className="panel">
      <div className="panel-head"><div><p className="eyebrow">TEACHING & LEARNING · ASSESSMENT</p><h2>Learning gradebook</h2><p>Configure assignment scoring rules, grade submitted work and review cohort-level progress.</p></div>
        <button type="button" className="btn secondary" onClick={() => { void loadOfferings(); void loadAssignments(); void loadGradebook(); }} disabled={loading || saving}>↻ Refresh</button>
      </div>
      {message && <p className="alert" role="status">{message}</p>}
      <div className="faculty-discovery-controls">
        <label>Active course offering<select value={offeringId} onChange={event => { setOfferingId(event.target.value); setAssignmentId(""); setGradebook(null); }} disabled={offeringState !== "ready"}>
          <option value="">Select an offering</option>{offerings.map(item => <option key={item._id} value={item._id}>{item.code ?? item._id} · {item.title ?? "Course offering"}</option>)}
        </select></label>
        <label>Assignment<select value={assignmentId} onChange={event => setAssignmentId(event.target.value)} disabled={!offeringId || loading}>
          <option value="">Select an assignment</option>{assignments.map(item => <option key={item._id} value={item._id}>{item.title} · {item.status}</option>)}
        </select></label>
      </div>
      {offeringState === "unavailable" && <div className="empty"><p>Verified course offering data is unavailable.</p></div>}
      {loading && <p role="status">Loading assignment gradebook…</p>}
    </section>
    {gradebook && <>
      <section className="panel">
        <div className="panel-head"><div><h2>{gradebook.assignment.title}</h2><p>Bounded to the selected active tenant offering · maximum {gradebook.limit} submissions.</p></div><span className="pill">{gradebook.assignment.status}</span></div>
        <div className="workspace-shortcut-grid">
          <article className="workspace-shortcut"><strong>{gradebook.summary.submissions}</strong><small>Submissions</small></article>
          <article className="workspace-shortcut"><strong>{gradebook.summary.graded}</strong><small>Graded</small></article>
          <article className="workspace-shortcut"><strong>{gradebook.summary.awaitingGrade}</strong><small>Awaiting grade</small></article>
          <article className="workspace-shortcut"><strong>{gradebook.summary.averagePercentage === null ? "—" : gradebook.summary.averagePercentage + "%"}</strong><small>Average percentage</small></article>
        </div>
        {!gradebook.scheme ? <div className="panel form-panel">
          <h3>Configure grading rules</h3>
          <p>Rules are fixed after setup. Configure maximum points and pass threshold before recording grades.</p>
          <label>Maximum points<input type="number" min="1" max="100000" step="0.01" value={maximumPoints} onChange={event => setMaximumPoints(event.target.value)} /></label>
          <label>Pass threshold (%)<input type="number" min="0" max="100" step="0.01" value={passPercentage} onChange={event => setPassPercentage(event.target.value)} /></label>
          <button type="button" className="btn primary" onClick={() => void createScheme()} disabled={saving}>Save immutable grading rules</button>
        </div> : <p className="inline-note">Maximum: {gradebook.scheme.maximumPoints} points · Pass threshold: {gradebook.scheme.passPercentage}%</p>}
      </section>
      <section className="panel table-panel">
        <div className="panel-head"><div><h2>Submitted work</h2><p>Scores are calculated against the assignment's fixed grading scheme. Published grades are immutable here.</p></div></div>
        {gradebook.items.length === 0 ? <div className="empty"><h3>No submissions yet</h3><p>Submitted learner work will appear here after it is received.</p></div> :
          <div className="workspace-shortcut-grid">{gradebook.items.map(row => <article className="workspace-shortcut" key={row.submissionId}>
            <div className="panel-head"><strong>Student record {row.studentResourceId}</strong><span className="pill">{row.grade ? row.grade.outcome : row.submissionStatus}</span></div>
            <small>Attempt {row.attempt} · Submitted {new Date(row.submittedAt).toLocaleString()}</small>
            <p>{row.responseText}</p>
            {row.grade ? <><strong>{row.grade.score} / {row.grade.maximumPoints} ({row.grade.percentage}%)</strong><p>{row.grade.feedback}</p></> :
              gradebook.scheme && (row.submissionStatus === "submitted" || row.submissionStatus === "reviewed") ? <>
                <label>Score<input type="number" min="0" max={gradebook.scheme.maximumPoints} step="0.01" value={scores[row.submissionId] ?? ""} onChange={event => setScores(previous => ({ ...previous, [row.submissionId]: event.target.value }))} /></label>
                <label>Feedback<textarea rows={3} value={feedback[row.submissionId] ?? ""} onChange={event => setFeedback(previous => ({ ...previous, [row.submissionId]: event.target.value }))} /></label>
                <button type="button" className="btn primary" onClick={() => void grade(row)} disabled={saving}>Record grade</button>
              </> : <p className="inline-note">This submission is not currently eligible for grading.</p>}
          </article>)}</div>}
      </section>
    </>}
  </div>;
}
