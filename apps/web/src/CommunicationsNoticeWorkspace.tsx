import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;
type NoticeStatus = "draft" | "scheduled" | "published" | "withdrawn";
type Notice = {
  _id: string;
  tenantId: string;
  title: string;
  body: string;
  status: NoticeStatus;
  scheduledAt: string | null;
  publishedAt: string | null;
  withdrawnAt: string | null;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
};
type LoadState = "idle" | "loading" | "ready" | "unauthorized" | "unavailable";
const statuses: NoticeStatus[] = ["draft", "scheduled", "published", "withdrawn"];

function isNotice(value: unknown): value is Notice {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return typeof item._id === "string" && typeof item.tenantId === "string" &&
    typeof item.title === "string" && typeof item.body === "string" &&
    statuses.includes(item.status as NoticeStatus) &&
    (item.scheduledAt === null || typeof item.scheduledAt === "string") &&
    (item.publishedAt === null || typeof item.publishedAt === "string") &&
    (item.withdrawnAt === null || typeof item.withdrawnAt === "string") &&
    typeof item.createdBy === "string" && typeof item.updatedBy === "string" &&
    typeof item.createdAt === "string" && Number.isFinite(Date.parse(item.createdAt)) &&
    typeof item.updatedAt === "string" && Number.isFinite(Date.parse(item.updatedAt));
}

function isNoticeList(value: unknown): value is Notice[] {
  return Array.isArray(value) && value.length <= 100 && value.every(isNotice);
}

function isMutation(value: unknown, id?: string): value is Notice {
  return isNotice(value) && (!id || value._id === id);
}

export default function CommunicationsNoticeWorkspace({ request }: { request: ApiRequest }) {
  const sequence = useRef(0);
  const mutation = useRef(0);
  const [rows, setRows] = useState<Notice[]>([]);
  const [filter, setFilter] = useState<"all" | NoticeStatus>("all");
  const [state, setState] = useState<LoadState>("idle");
  const [message, setMessage] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Notice | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);
  const [scheduleTarget, setScheduleTarget] = useState<Notice | null>(null);
  const [scheduleValue, setScheduleValue] = useState("");

  const load = useCallback(async () => {
    const current = ++sequence.current;
    setState("loading");
    setMessage("");
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (filter !== "all") params.set("status", filter);
      const result: unknown = await request<unknown>("/communications/notices?" + params.toString());
      if (current !== sequence.current) return;
      if (!isNoticeList(result)) throw new Error("INVALID_RESPONSE");
      setRows(result);
      setState("ready");
    } catch (error) {
      if (current !== sequence.current) return;
      setRows([]);
      setState(error instanceof Error && error.message === "AUTH" ? "unauthorized" : "unavailable");
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "Your session or communications.notice.read permission is missing."
        : "The notice registry could not be loaded. No sample notices are displayed.");
    }
  }, [request, filter]);

  useEffect(() => {
    void load();
    return () => { sequence.current += 1; mutation.current += 1; };
  }, [load]);

  function openCreate() {
    setEditing(null); setTitle(""); setBody(""); setFormOpen(true); setMessage("");
  }

  function openEdit(notice: Notice) {
    if (notice.status !== "draft") return;
    setEditing(notice); setTitle(notice.title); setBody(notice.body); setFormOpen(true); setMessage("");
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (title.trim().length < 3 || title.trim().length > 160 || body.trim().length < 1 || body.trim().length > 8000) {
      setMessage("Enter a title of 3–160 characters and body text of 1–8000 characters.");
      return;
    }
    const current = ++mutation.current;
    setSaving(true); setMessage("");
    try {
      const result: unknown = editing
        ? await request<unknown>("/communications/notices/" + encodeURIComponent(editing._id), {
            method: "PATCH",
            body: JSON.stringify({ title: title.trim(), body: body.trim(), expectedUpdatedAt: editing.updatedAt })
          })
        : await request<unknown>("/communications/notices", {
            method: "POST", body: JSON.stringify({ title: title.trim(), body: body.trim() })
          });
      if (!isMutation(result, editing?._id)) throw new Error("INVALID_RESPONSE");
      if (current !== mutation.current) return;
      setFormOpen(false); setEditing(null); setTitle(""); setBody("");
      await load();
      if (current === mutation.current) setMessage(editing ? "Draft updated." : "Draft notice created.");
    } catch (error) {
      if (current !== mutation.current) return;
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "You are not authorized to create or edit notices."
        : "Notice save failed. The draft may have changed; refresh before retrying.");
    } finally { if (current === mutation.current) setSaving(false); }
  }

  async function transition(notice: Notice, action: "publish" | "withdraw") {
    if (action === "withdraw" && !window.confirm("Withdraw “" + notice.title + "”?")) return;
    const current = ++mutation.current;
    setSaving(true); setMessage("");
    try {
      const result: unknown = await request<unknown>("/communications/notices/" + encodeURIComponent(notice._id) + "/" + action, {
        method: "POST", body: JSON.stringify({ expectedUpdatedAt: notice.updatedAt })
      });
      if (!isMutation(result, notice._id)) throw new Error("INVALID_RESPONSE");
      if (current !== mutation.current) return;
      await load();
      if (current === mutation.current) setMessage(action === "publish" ? "Notice published." : "Notice withdrawn.");
    } catch (error) {
      if (current !== mutation.current) return;
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "The required notice lifecycle permission is missing."
        : "The notice could not be transitioned. It may have changed; refresh and review its current status.");
    } finally { if (current === mutation.current) setSaving(false); }
  }

  async function schedule(event: FormEvent) {
    event.preventDefault();
    if (!scheduleTarget || !scheduleValue) return;
    const scheduledAt = new Date(scheduleValue);
    if (!Number.isFinite(scheduledAt.getTime()) || scheduledAt.getTime() <= Date.now()) {
      setMessage("Choose a future publication date and time.");
      return;
    }
    const current = ++mutation.current;
    setSaving(true); setMessage("");
    try {
      const result: unknown = await request<unknown>("/communications/notices/" + encodeURIComponent(scheduleTarget._id) + "/schedule", {
        method: "POST",
        body: JSON.stringify({ scheduledAt: scheduledAt.toISOString(), expectedUpdatedAt: scheduleTarget.updatedAt })
      });
      if (!isMutation(result, scheduleTarget._id)) throw new Error("INVALID_RESPONSE");
      if (current !== mutation.current) return;
      setScheduleTarget(null); setScheduleValue("");
      await load();
      if (current === mutation.current) setMessage("Notice schedule saved. Delivery will occur only when the scheduled-publication worker is enabled.");
    } catch (error) {
      if (current !== mutation.current) return;
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "You are not authorized to schedule notices."
        : "Notice scheduling failed. Refresh the notice and verify the requested time.");
    } finally { if (current === mutation.current) setSaving(false); }
  }

  if (state === "loading" || state === "idle") return <section className="panel loading">Loading tenant notices…</section>;
  if (state !== "ready") return <section className="panel"><div className="empty"><h2>{state === "unauthorized" ? "Notice authoring access required" : "Notice service unavailable"}</h2><p>{message}</p></div><div className="center"><button type="button" className="btn secondary" onClick={() => void load()}>Retry</button></div></section>;

  return <div className="workspace-stack">
    <section className="panel">
      <div className="panel-head"><div><p className="eyebrow">COMMUNICATIONS · TENANT WORKSPACE</p><h2>Notices and announcements</h2><p>Author, review, schedule, publish and withdraw institution notices.</p></div><button type="button" className="btn primary" onClick={openCreate} disabled={saving}>＋ Create notice</button></div>
      <div className="faculty-discovery-controls">
        <label>Notice status<select value={filter} onChange={event => setFilter(event.target.value as "all" | NoticeStatus)}><option value="all">All statuses</option>{statuses.map(value => <option key={value} value={value}>{value[0].toUpperCase()+value.slice(1)}</option>)}</select></label>
        <span className="faculty-result-count" role="status" aria-live="polite">{rows.length} notice(s) loaded</span>
        <button type="button" className="btn secondary" onClick={() => void load()} disabled={saving}>↻ Refresh</button>
      </div>
      {message && <p className="alert" role="status">{message}</p>}
    </section>
    {formOpen && <form className="panel form-panel" onSubmit={save}>
      <div className="panel-head"><div><h2>{editing ? "Edit draft notice" : "Create draft notice"}</h2><p>Only draft notices can be edited. Publishing and withdrawal are separately permissioned.</p></div><button type="button" className="btn secondary" onClick={() => setFormOpen(false)}>Cancel</button></div>
      <label>Notice title<input required minLength={3} maxLength={160} value={title} onChange={event => setTitle(event.target.value)} /></label>
      <label>Notice content<textarea required rows={6} maxLength={8000} value={body} onChange={event => setBody(event.target.value)} /></label>
      <button type="submit" className="btn primary" disabled={saving}>{saving ? "Saving…" : "Save draft"}</button>
    </form>}
    {scheduleTarget && <form className="panel form-panel" onSubmit={schedule}>
      <div className="panel-head"><div><h2>Schedule notice</h2><p>{scheduleTarget.title}</p></div><button type="button" className="btn secondary" onClick={() => setScheduleTarget(null)}>Cancel</button></div>
      <label>Publication date and time<input type="datetime-local" required value={scheduleValue} onChange={event => setScheduleValue(event.target.value)} /></label>
      <p className="inline-note">This saves a future scheduled state. Automated publication and recipient delivery require the scheduled-publication worker and audience-delivery integration.</p>
      <button type="submit" className="btn primary" disabled={saving}>Save schedule</button>
    </form>}
    <section className="panel table-panel">
      <div className="panel-head"><div><h2>Notice register</h2><p>Only authenticated tenant records are shown; no sample notices are inserted.</p></div></div>
      {rows.length === 0 ? <div className="empty"><h3>No notices found</h3><p>Create a draft notice to begin the publishing workflow.</p></div> :
        <div className="workspace-shortcut-grid">{rows.map(notice => <article className="workspace-shortcut" key={notice._id}>
          <div className="panel-head"><strong>{notice.title}</strong><span className="pill">{notice.status}</span></div>
          <p>{notice.body}</p>
          <small>Updated {new Date(notice.updatedAt).toLocaleString()}</small>
          {notice.scheduledAt && <small>Scheduled {new Date(notice.scheduledAt).toLocaleString()}</small>}
          <div className="row-actions">
            {notice.status === "draft" && <><button type="button" className="btn secondary" onClick={() => openEdit(notice)} disabled={saving}>Edit</button><button type="button" className="btn secondary" onClick={() => {setScheduleTarget(notice);setScheduleValue("");}} disabled={saving}>Schedule</button><button type="button" className="btn primary" onClick={() => void transition(notice,"publish")} disabled={saving}>Publish now</button></>}
            {(notice.status === "published" || notice.status === "scheduled") && <button type="button" className="btn secondary" onClick={() => void transition(notice,"withdraw")} disabled={saving}>Withdraw</button>}
          </div>
        </article>)}</div>}
    </section>
  </div>;
}
