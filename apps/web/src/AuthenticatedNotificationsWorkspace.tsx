import { useCallback, useEffect, useState, type FormEvent } from "react";

type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;
type NotificationItem = {
  notificationId: string;
  title: string;
  body: string;
  category: "academic" | "finance" | "service" | "system";
  createdAt: string;
  readAt: string | null;
};
type InboxResponse = { items: NotificationItem[]; unreadCount: number; limit: number };
function isInbox(value: unknown): value is InboxResponse {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return Array.isArray(record.items) && Number.isInteger(record.unreadCount) &&
    record.items.every(item => {
      if (!item || typeof item !== "object") return false;
      const row = item as Record<string, unknown>;
      return typeof row.notificationId === "string" && typeof row.title === "string" &&
        typeof row.body === "string" && ["academic", "finance", "service", "system"].includes(String(row.category)) &&
        typeof row.createdAt === "string" && (row.readAt === null || typeof row.readAt === "string");
    });
}

export default function AuthenticatedNotificationsWorkspace({ request }: { request: ApiRequest }) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "unavailable">("loading");
  const [message, setMessage] = useState("");
  const [recipientSubjectId, setRecipientSubjectId] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<NotificationItem["category"]>("academic");
  const [sending, setSending] = useState(false);

  const refresh = useCallback(async () => {
    setState("loading");
    setMessage("");
    try {
      const result: unknown = await request("/notifications/me?limit=50");
      if (!isInbox(result)) throw new Error("The notification inbox response failed validation.");
      setItems(result.items);
      setUnreadCount(result.unreadCount);
      setState("ready");
    } catch (error) {
      setItems([]);
      setUnreadCount(0);
      setMessage(error instanceof Error ? error.message : "The notification inbox is unavailable.");
      setState("unavailable");
    }
  }, [request]);

  useEffect(() => {
    void refresh();
    const tenantChanged = () => { setItems([]); void refresh(); };
    const sessionExpired = () => {
      setItems([]);
      setUnreadCount(0);
      setMessage("Your session has expired. Sign in again to view notifications.");
      setState("unavailable");
    };
    window.addEventListener("ulms:tenant-context-changed", tenantChanged);
    window.addEventListener("ulms:session-expired", sessionExpired);
    return () => {
      window.removeEventListener("ulms:tenant-context-changed", tenantChanged);
      window.removeEventListener("ulms:session-expired", sessionExpired);
    };
  }, [refresh]);

  const markRead = async (item: NotificationItem) => {
    try {
      await request(`/notifications/me/${encodeURIComponent(item.notificationId)}/read`, { method: "PATCH" });
      setItems(current => current.map(row => row.notificationId === item.notificationId
        ? { ...row, readAt: new Date().toISOString() } : row));
      setUnreadCount(current => Math.max(0, current - (item.readAt === null ? 1 : 0)));
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The notification could not be marked as read.");
    }
  };

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setMessage("");
    try {
      await request("/notifications", {
        method: "POST",
        body: JSON.stringify({ recipientSubjectId, title, body, category })
      });
      setRecipientSubjectId("");
      setTitle("");
      setBody("");
      setMessage("Notification saved to the recipient's in-app inbox. External delivery is not implied.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The notification could not be created.");
    } finally {
      setSending(false);
    }
  };

  return <div className="workspace-stack">
    <section className="panel">
      <div className="panel-head">
        <div><h2>Institution inbox</h2><p>Private notifications addressed to your account in the active institution.</p></div>
        <div><strong>{unreadCount}</strong><span> unread</span></div>
      </div>
      {state === "loading" && <p role="status">Loading notifications…</p>}
      {state === "unavailable" && <div className="alert" role="alert">{message} This inbox requires an authenticated session and active institution.</div>}
      {state === "ready" && items.length === 0 && <p className="empty-state">Your inbox is empty.</p>}
      {state === "ready" && <ol className="activity-list">
        {items.map(item => <li key={item.notificationId}>
          <div><strong>{item.title}</strong><p>{item.body}</p><small>{item.category} · {new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.createdAt))}</small></div>
          <div>{item.readAt === null
            ? <button type="button" className="btn secondary" onClick={() => void markRead(item)}>Mark read</button>
            : <span className="pill">Read</span>}</div>
        </li>)}
      </ol>}
      <div className="panel-actions"><button type="button" className="btn secondary" onClick={() => void refresh()} disabled={state === "loading"}>Refresh inbox</button></div>
    </section>
    <section className="panel">
      <div className="panel-head"><div><h2>Send an in-app notification</h2><p>Requires the server permission communications.notification.send and an active recipient membership.</p></div></div>
      <form className="form-panel" onSubmit={send}>
        <label>Recipient subject ID<input value={recipientSubjectId} onChange={event => setRecipientSubjectId(event.target.value)} required maxLength={128} autoComplete="off"/></label>
        <label>Title<input value={title} onChange={event => setTitle(event.target.value)} required maxLength={160}/></label>
        <label>Message<textarea value={body} onChange={event => setBody(event.target.value)} required maxLength={4000} rows={4}/></label>
        <label>Category<select value={category} onChange={event => setCategory(event.target.value as NotificationItem["category"])}><option value="academic">Academic</option><option value="finance">Finance</option><option value="service">Service</option><option value="system">System</option></select></label>
        <div className="panel-actions"><button className="btn primary" type="submit" disabled={sending}>{sending ? "Saving…" : "Send notification"}</button></div>
      </form>
      {message && <p className="alert" role="status">{message}</p>}
      <p className="muted">This first slice persists in-app inbox messages. Email, SMS, push delivery, user preferences, receipts, retries and dead-letter recovery are separate integrations and are not represented as active here.</p>
    </section>
  </div>;
}
