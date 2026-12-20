import { useCallback, useEffect, useRef, useState } from "react";
import { createOfflineDataStore, offlineDataPolicy, type OfflineDataStore } from "./offline-data-store.mjs";

type Props = { tenantId: string | null; subjectId: string | null };
type State = "signed-out" | "loading" | "ready" | "unavailable";
export default function OfflineDataWorkspace({ tenantId, subjectId }: Props) {
  const storeRef = useRef<OfflineDataStore | null>(null);
  const sequence = useRef(0);
  const [state, setState] = useState<State>("signed-out");
  const [counts, setCounts] = useState({ course: 0, notices: 0 });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const current = ++sequence.current;
    if (!tenantId || !subjectId) {
      storeRef.current = null;
      setCounts({ course: 0, notices: 0 });
      setState("signed-out");
      setMessage("Sign in and select an institution to manage this identity's local offline data.");
      return;
    }
    setState("loading");
    setMessage("");
    const previous = storeRef.current;
    storeRef.current = null;
    if (previous) await previous.close();
    try {
      const store = createOfflineDataStore({ tenantId, subjectId });
      storeRef.current = store;
      const [course, notices] = await Promise.all([
        store.list("published-course-material"),
        store.list("public-notice")
      ]);
      if (current !== sequence.current) { await store.close(); return; }
      setCounts({ course: course.length, notices: notices.length });
      setState("ready");
      setMessage("Local records are isolated to the signed-in identity and active institution on this browser origin.");
    } catch {
      if (current !== sequence.current) return;
      storeRef.current = null;
      setCounts({ course: 0, notices: 0 });
      setState("unavailable");
      setMessage("IndexedDB is unavailable or blocked. ULMS will not fall back to localStorage or cache data in an unscoped store.");
    }
  }, [tenantId, subjectId]);

  useEffect(() => {
    void refresh();
    const invalidate = () => { sequence.current += 1; const store = storeRef.current; storeRef.current = null; if (store) void store.close(); setCounts({ course: 0, notices: 0 }); setState("signed-out"); };
    window.addEventListener("ulms:session-expired", invalidate);
    return () => {
      sequence.current += 1;
      window.removeEventListener("ulms:session-expired", invalidate);
      const store = storeRef.current;
      storeRef.current = null;
      if (store) void store.close();
    };
  }, [refresh]);

  async function clearAll() {
    const store = storeRef.current;
    if (!store || state !== "ready" || busy) return;
    setBusy(true); setMessage("");
    try {
      const removed = await store.clear();
      await refresh();
      setMessage(removed + " local offline record(s) cleared for this identity and institution.");
    } catch {
      setMessage("The local offline records could not be cleared. Refresh and retry.");
    } finally { setBusy(false); }
  }

  return <section className="panel" aria-labelledby="offline-data-title">
    <div className="panel-head"><div><p className="eyebrow">OFF-002 · INDEXEDDB LOCAL PERSISTENCE</p><h2 id="offline-data-title">Local offline data</h2>
      <p>Tenant- and user-partitioned browser storage for explicitly approved, non-sensitive reference content.</p></div>
      <span className={"pill " + (state === "ready" ? "green" : "amber")}><i/>{state === "ready" ? "Scoped store ready" : state === "loading" ? "Checking…" : state === "unavailable" ? "Unavailable" : "Sign-in required"}</span>
    </div>
    {message && <p className="form-hint" role="status" aria-live="polite">{message}</p>}
    {state === "ready" && <div className="device-storage-metrics">
      <div><span>Published course references</span><b>{counts.course}</b></div>
      <div><span>Public notices</span><b>{counts.notices}</b></div>
      <div><span>Approved categories</span><b>{offlineDataPolicy.categories.length}</b></div>
    </div>}
    <div className="panel-actions">
      <button type="button" className="btn secondary" onClick={() => void refresh()} disabled={state === "loading" || busy}>↻ Refresh local data</button>
      <button type="button" className="btn secondary" onClick={() => void clearAll()} disabled={state !== "ready" || busy || counts.course + counts.notices === 0}>{busy ? "Clearing…" : "Clear this identity's local data"}</button>
    </div>
    <p className="form-hint">Only the published-course-material and public-notice categories are permitted. Credentials, personal records, grades, submissions, transcripts, financial data and health data are rejected. Browser storage is not encrypted by this module; do not place confidential or restricted content here.</p>
  </section>;
}
