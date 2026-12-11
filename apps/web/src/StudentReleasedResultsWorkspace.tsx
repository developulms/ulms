import { useRef, useState } from "react";

type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;
type ReleasedResult = {
  enrollmentId: string;
  weightedPercentage: number;
  grade?: string;
  gradePoint?: number;
};
type ReleasedSnapshot = {
  snapshotId: string;
  courseOfferingId: string;
  assessmentIds: string[];
  assessmentCount: number;
  gradingScheme: { gradingSchemeId: string; version: number; name: string } | null;
  items: ReleasedResult[];
  createdAt: string;
  sourceHash: string;
  release: { releaseEventId: string; releaseVersion: number; releasedAt: string };
};
type ReleasedHistory = {
  items: ReleasedSnapshot[];
  limit: 100;
  hasMore: boolean;
  nextCursor: string | null;
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isReleasedHistory(value: unknown): value is ReleasedHistory {
  if (!value || typeof value !== "object") return false;
  const page = value as Record<string, unknown>;
  if (page.limit !== 100 || typeof page.hasMore !== "boolean" ||
      (page.nextCursor !== null && (typeof page.nextCursor !== "string" || !UUID.test(page.nextCursor))) ||
      page.hasMore !== (page.nextCursor !== null) || !Array.isArray(page.items) ||
      page.items.length > 100) return false;
  const snapshots = page.items as unknown[];
  return snapshots.every(raw => {
    if (!raw || typeof raw !== "object") return false;
    const item = raw as Record<string, unknown>;
    if (typeof item.snapshotId !== "string" || !UUID.test(item.snapshotId) ||
        typeof item.courseOfferingId !== "string" || !UUID.test(item.courseOfferingId) ||
        !Array.isArray(item.assessmentIds) || item.assessmentIds.length < 1 ||
        item.assessmentIds.length > 200 ||
        !item.assessmentIds.every(id => typeof id === "string" && UUID.test(id)) ||
        typeof item.assessmentCount !== "number" || !Number.isInteger(item.assessmentCount) ||
        item.assessmentCount !== item.assessmentIds.length ||
        typeof item.createdAt !== "string" || !Number.isFinite(Date.parse(item.createdAt)) ||
        typeof item.sourceHash !== "string" || !/^[a-f0-9]{64}$/.test(item.sourceHash) ||
        !Array.isArray(item.items) || item.items.length < 1 || item.items.length > 200 ||
        "studentResourceId" in item || !item.release || typeof item.release !== "object") return false;
    if (item.gradingScheme !== null) {
      if (!item.gradingScheme || typeof item.gradingScheme !== "object") return false;
      const scheme = item.gradingScheme as Record<string, unknown>;
      if (typeof scheme.gradingSchemeId !== "string" || !UUID.test(scheme.gradingSchemeId) ||
          typeof scheme.version !== "number" || !Number.isInteger(scheme.version) || scheme.version < 1 ||
          typeof scheme.name !== "string" || !scheme.name.trim() || scheme.name.length > 120) return false;
    }
    const release = item.release as Record<string, unknown>;
    if (typeof release.releaseEventId !== "string" || !UUID.test(release.releaseEventId) ||
        typeof release.releaseVersion !== "number" || !Number.isInteger(release.releaseVersion) ||
        release.releaseVersion < 1 || typeof release.releasedAt !== "string" ||
        !Number.isFinite(Date.parse(release.releasedAt))) return false;
    return item.items.every(rawResult => {
      if (!rawResult || typeof rawResult !== "object") return false;
      const result = rawResult as Record<string, unknown>;
      return typeof result.enrollmentId === "string" && UUID.test(result.enrollmentId) &&
        typeof result.weightedPercentage === "number" && Number.isFinite(result.weightedPercentage) &&
        result.weightedPercentage >= 0 && result.weightedPercentage <= 100 &&
        (result.grade === undefined || (typeof result.grade === "string" &&
          !!result.grade.trim() && result.grade.length <= 16)) &&
        (result.gradePoint === undefined || (typeof result.gradePoint === "number" &&
          Number.isFinite(result.gradePoint) && result.gradePoint >= 0 && result.gradePoint <= 10)) &&
        !("studentResourceId" in result);
    });
  }) && new Set(snapshots.map(item => (item as { snapshotId: string }).snapshotId)).size === snapshots.length;
}

export default function StudentReleasedResultsWorkspace({ request, onNavigate }: { request: ApiRequest; onNavigate: (view: "learning" | "assessment" | "records" | "finance" | "library" | "communications") => void }) {
  const [items, setItems] = useState<ReleasedSnapshot[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const loadSequence = useRef(0);
  const requestInFlight = useRef(false);
  const consumedCursors = useRef(new Set<string>());

  async function loadResults(append = false) {
    if (requestInFlight.current && append) return;
    const sequence = append ? loadSequence.current : ++loadSequence.current;
    const cursor = append ? nextCursor : null;
    if (append && (!cursor || consumedCursors.current.has(cursor))) {
      setError("The results history returned a repeated pagination cursor. Reload the history before continuing.");
      return;
    }
    requestInFlight.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    if (!append) {
      consumedCursors.current.clear();
      setItems([]);
      setNextCursor(null);
      setHasMore(false);
      setLoaded(false);
    }
    try {
      const result: unknown = await request<unknown>(
        "/academic/gradebook/me/released-result-history" +
        (cursor ? "?cursor=" + encodeURIComponent(cursor) : "")
      );
      if (sequence !== loadSequence.current) return;
      if (!isReleasedHistory(result)) {
        throw new Error("The student-results response failed validation and was not displayed.");
      }
      if (result.nextCursor && (result.nextCursor === cursor || consumedCursors.current.has(result.nextCursor))) {
        throw new Error("The results history returned a pagination cursor loop. Reload the history before continuing.");
      }
      if (append) {
        const existingIds = new Set(items.map(item => item.snapshotId));
        if (result.items.some(item => existingIds.has(item.snapshotId))) {
          throw new Error("The results history returned duplicate snapshots across pages. Reload the history before continuing.");
        }
      }
      if (cursor) consumedCursors.current.add(cursor);
      setItems(current => append ? [...current, ...result.items] : result.items);
      setNextCursor(result.nextCursor);
      setHasMore(result.hasMore);
      setLoaded(true);
      setNotice(result.items.length === 0
        ? (result.hasMore ? "No released results on this page. More history is available." :
          "No currently released academic results were found.")
        : "Loaded " + result.items.length + " released result snapshot" +
          (result.items.length === 1 ? "." : "s."));
    } catch (cause) {
      if (sequence !== loadSequence.current) return;
      setLoaded(false);
      setError(cause instanceof Error && cause.message === "AUTH"
        ? "Your institution membership or student-results permission could not be verified."
        : cause instanceof Error && cause.message === "API"
          ? "The released-results service is not available for this institution yet. No unverified or draft results are displayed."
          : cause instanceof Error ? cause.message : "Student results could not be loaded.");
    } finally {
      if (sequence === loadSequence.current) {
        requestInFlight.current = false;
        setBusy(false);
      }
    }
  }

  return (
    <div className="workspace-stack">
      <section className="student-service-shortcuts" aria-label="Student services">
        <div className="panel-head"><div><p className="eyebrow">STUDENT SERVICES</p><h2>Your university services</h2><p>Open a functional service workspace. Each domain enforces its own access policy.</p></div></div>
        <div className="workspace-shortcut-grid">
          <button type="button" className="workspace-shortcut" onClick={() => onNavigate("learning")}><span>My learning</span><small>Course spaces and learning activities</small><b aria-hidden="true">→</b></button>
          <button type="button" className="workspace-shortcut" onClick={() => onNavigate("assessment")}><span>Assessments</span><small>Tasks, submissions and feedback</small><b aria-hidden="true">→</b></button>
          <button type="button" className="workspace-shortcut" onClick={() => onNavigate("records")}><span>Academic records</span><small>Results and transcript services</small><b aria-hidden="true">→</b></button>
          <button type="button" className="workspace-shortcut" onClick={() => onNavigate("finance")}><span>Student finance</span><small>Fees, invoices and payment services</small><b aria-hidden="true">→</b></button>
          <button type="button" className="workspace-shortcut" onClick={() => onNavigate("library")}><span>Library</span><small>Catalogue, loans and digital resources</small><b aria-hidden="true">→</b></button>
          <button type="button" className="workspace-shortcut" onClick={() => onNavigate("communications")}><span>Notices & messages</span><small>Announcements and messaging</small><b aria-hidden="true">→</b></button>
        </div>
      </section>
      <section className="panel">
        <div className="panel-head">
          <div>
            <p className="eyebrow">STUDENT SELF-SERVICE</p>
            <h2>My released results</h2>
            <p>Official academic results formally released to your signed-in student identity in the active institution.</p>
          </div>
          <span className="pill green"><i />Official results only</span>
        </div>
        <div className="inline-note">
          Your student record is resolved by the server from your authenticated identity and active tenant membership.
          Draft, unpublished, revoked and superseded results are not displayed. If your account is not linked to a student
          record, contact your institution registrar.
        </div>
        <div className="form-actions">
          <button type="button" className="btn primary" disabled={busy}
            onClick={() => void loadResults(false)}>
            {busy && !loaded ? "Loading…" : loaded ? "Refresh my results" : "Load my released results"}
          </button>
        </div>
      </section>

      {error && <div className="alert" role="alert">{error}
        <div className="form-actions"><button type="button" className="btn secondary" disabled={busy}
          onClick={() => void loadResults(false)}>Retry</button></div>
      </div>}
      {notice && <div className="alert" role="status">{notice}</div>}
      {busy && <div className="panel loading" role="status">Retrieving institutionally released academic records…</div>}
      {loaded && items.length === 0 && !hasMore && !busy && <div className="panel">
        <div className="empty"><span>✓</span><h3>No released results</h3>
          <p>There are no currently released academic result snapshots for your student account.</p></div>
      </div>}
      {items.length > 0 && <section className="panel">
        <div className="panel-head">
          <div><h2>Official released results</h2>
            <p>{items.length} immutable result snapshot{items.length === 1 ? "" : "s"}</p></div>
        </div>
        <div className="workspace-stack">
          {items.map(snapshot => <article className="panel result-snapshot" key={snapshot.snapshotId}>
            <div className="panel-head">
              <div><h3>Course offering {snapshot.courseOfferingId.slice(0, 8).toUpperCase()}</h3>
                <p>Released {new Date(snapshot.release.releasedAt).toLocaleString()} · {snapshot.assessmentCount} assessment{snapshot.assessmentCount === 1 ? "" : "s"}</p>
              </div>
              <span className="pill green"><i />Released · v{snapshot.release.releaseVersion}</span>
            </div>
            {snapshot.gradingScheme && <p className="form-hint">Grading scheme: {snapshot.gradingScheme.name} · version {snapshot.gradingScheme.version}</p>}
            <div className="table-scroll"><table>
              <caption>Published result entries</caption>
              <thead><tr><th>Weighted result</th><th>Grade</th><th>Grade point</th></tr></thead>
              <tbody>{snapshot.items.map(result => <tr key={result.enrollmentId}>
                <td>{result.weightedPercentage.toFixed(2)}%</td>
                <td>{result.grade ?? "—"}</td>
                <td>{result.gradePoint === undefined ? "—" : result.gradePoint.toFixed(2)}</td>
              </tr>)}</tbody>
            </table></div>
            <details><summary>Release verification details</summary>
              <p className="form-hint">Snapshot ID: {snapshot.snapshotId}</p>
              <p className="form-hint">Release event: {snapshot.release.releaseEventId}</p>
              <p className="form-hint">Source SHA-256: {snapshot.sourceHash}</p>
            </details>
          </article>)}
        </div>
        {hasMore && <div className="form-actions">
          <button type="button" className="btn secondary" disabled={busy} onClick={() => void loadResults(true)}>
            {busy ? "Loading…" : "Load more released results"}
          </button>
        </div>}
      </section>}
    </div>
  );
}
