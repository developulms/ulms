import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { isNotificationCursorCycle, mergeNotificationPage } from "./notification-pagination.mjs";
import { COMMUNICATION_PREFERENCE_CATEGORIES, COMMUNICATION_PREFERENCE_CHANNELS, defaultCommunicationPreferenceMatrix, isCommunicationPreferenceMatrix } from "./communication-preferences-contract.mjs";

type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;
type NotificationItem = {
  notificationId: string;
  title: string;
  body: string;
  category: "academic" | "finance" | "service" | "system";
  createdAt: string;
  readAt: string | null;
};
type InboxResponse = { items: NotificationItem[]; unreadCount: number; limit: number; nextCursor: string | null };
type CreateNotificationResponse = {
  notificationId: string | null;
  createdAt: string;
  deliveryState: "in-app-persisted" | "in-app-suppressed";
};
function isCreatedNotification(value: unknown): value is CreateNotificationResponse {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  const validId = record.notificationId === null ||
    (typeof record.notificationId === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(record.notificationId));
  return validId && typeof record.createdAt === "string" && isIsoTimestamp(record.createdAt) &&
    (record.deliveryState === "in-app-persisted" || record.deliveryState === "in-app-suppressed") &&
    ((record.deliveryState === "in-app-persisted" && typeof record.notificationId === "string") ||
      (record.deliveryState === "in-app-suppressed" && record.notificationId === null));
}

function isIsoTimestamp(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString() === value;
}

function isInbox(value: unknown): value is InboxResponse {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  if (!Array.isArray(record.items) ||
      typeof record.unreadCount !== "number" || !Number.isSafeInteger(record.unreadCount) || record.unreadCount < 0 ||
      typeof record.limit !== "number" || !Number.isSafeInteger(record.limit) || record.limit < 1 || record.limit > 50 ||
      record.items.length > record.limit ||
      !(record.nextCursor === null || (typeof record.nextCursor === "string" &&
        record.nextCursor.length > 0 && record.nextCursor.length <= 512 &&
        /^[A-Za-z0-9_-]+$/.test(record.nextCursor)))) return false;

  const seen = new Set<string>();
  return record.items.every(item => {
    if (!item || typeof item !== "object") return false;
    const row = item as Record<string, unknown>;
    if (typeof row.notificationId !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(row.notificationId) ||
        seen.has(row.notificationId)) return false;
    seen.add(row.notificationId);
    return typeof row.title === "string" && row.title.trim().length > 0 && row.title.length <= 160 &&
      typeof row.body === "string" && row.body.trim().length > 0 && row.body.length <= 4000 &&
      ["academic", "finance", "service", "system"].includes(String(row.category)) &&
      isIsoTimestamp(row.createdAt) &&
      (row.readAt === null || isIsoTimestamp(row.readAt));
  });
}


type PreferenceMatrix = ReturnType<typeof defaultCommunicationPreferenceMatrix>;
function isPreferenceResponse(value: unknown): value is { preferences: PreferenceMatrix; updatedAt: string | null; schemaVersion: 1 } {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return record.schemaVersion === 1 && (record.updatedAt === null || isIsoTimestamp(record.updatedAt)) &&
    isCommunicationPreferenceMatrix(record.preferences);
}
function CommunicationPreferencesPanel({ request }: { request: ApiRequest }) {
  const [matrix, setMatrix] = useState<PreferenceMatrix>(() => defaultCommunicationPreferenceMatrix());
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "unavailable">("loading");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const epoch = useRef(0);
  const refresh = useCallback(async () => {
    const current = ++epoch.current;
    setState("loading"); setSaving(false); setMessage("");
    try {
      const result: unknown = await request("/notifications/preferences/me");
      if (current !== epoch.current) return;
      if (!isPreferenceResponse(result)) throw new Error("The communication preference response failed validation.");
      setMatrix(result.preferences); setUpdatedAt(result.updatedAt); setState("ready");
    } catch (error) {
      if (current !== epoch.current) return;
      setMatrix(defaultCommunicationPreferenceMatrix()); setUpdatedAt(null);
      setMessage(error instanceof Error ? error.message : "Communication preferences are unavailable.");
      setState("unavailable");
    }
  }, [request]);
  useEffect(() => {
    void refresh();
    const expired = () => {
      epoch.current += 1; setSaving(false); setMatrix(defaultCommunicationPreferenceMatrix());
      setUpdatedAt(null); setMessage("Your session has expired. Sign in again to manage communication preferences.");
      setState("unavailable");
    };
    window.addEventListener("ulms:session-expired", expired);
    return () => { epoch.current += 1; window.removeEventListener("ulms:session-expired", expired); };
  }, [refresh]);
  const change = async (category: keyof PreferenceMatrix, channel: "inApp" | "email" | "push", enabled: boolean) => {
    if (saving || (category === "system" && channel === "inApp")) return;
    const current = epoch.current;
    setSaving(true); setMessage("");
    try {
      const result: unknown = await request("/notifications/preferences/me", {
        method: "PUT", headers: { "content-type": "application/json" },
        body: JSON.stringify({ preferences: { [category]: { [channel]: enabled } },
          ...(updatedAt ? { expectedUpdatedAt: updatedAt } : {}) })
      });
      if (current !== epoch.current) return;
      if (!isPreferenceResponse(result)) throw new Error("The updated communication preference response failed validation.");
      setMatrix(result.preferences); setUpdatedAt(result.updatedAt); setMessage("Preference saved.");
    } catch (error) {
      if (current === epoch.current) setMessage(error instanceof Error ? error.message : "The preference could not be saved.");
    } finally {
      if (current === epoch.current) setSaving(false);
    }
  };
  return <section className="panel" aria-labelledby="communication-preferences-heading">
    <div className="panel-head"><div><h2 id="communication-preferences-heading">Communication preferences</h2><p>Choose optional delivery channels by message category. Essential system notices remain in your secure in-app inbox. Email and push delivery adapters are not yet enabled.</p></div></div>
    {state === "loading" && <p role="status">Loading your preferences…</p>}
    {state === "unavailable" && <p className="alert" role="alert">{message} Preferences were not changed locally.</p>}
    {state === "ready" && <div className="table-scroll"><table>
      <thead><tr><th scope="col">Category</th>{COMMUNICATION_PREFERENCE_CHANNELS.map(channel => <th scope="col" key={channel}>{channel === "inApp" ? "In-app" : channel === "email" ? "Email" : "Push"}</th>)}</tr></thead>
      <tbody>{COMMUNICATION_PREFERENCE_CATEGORIES.map(category => <tr key={category}>
        <th scope="row">{category === "academic" ? "Academic" : category === "finance" ? "Finance" : category === "service" ? "Service" : "System"}</th>
        {COMMUNICATION_PREFERENCE_CHANNELS.map(channel => <td key={channel}>
          <label><input type="checkbox" checked={matrix[category][channel]} disabled={saving || (category === "system" && channel === "inApp")}
            onChange={event => void change(category, channel, event.target.checked)} />
            <span className="sr-only">{category} {channel} notifications</span>
          </label>
        </td>)}
      </tr>)}</tbody>
    </table></div>}
    {state === "ready" && <p className="inline-note">In-app preferences are enforced when notifications are created. Email and push preferences are stored for future adapters but do not currently trigger delivery.</p>}
    {state === "ready" && <div className="panel-actions"><button type="button" className="btn secondary" onClick={() => void refresh()} disabled={saving}>Refresh preferences</button></div>}
    {message && state === "ready" && <p className="muted" role="status">{message}</p>}
  </section>;
}

export default function AuthenticatedNotificationsWorkspace({ request }: { request: ApiRequest }) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [state, setState] = useState<"loading" | "ready" | "unavailable">("loading");
  const [inboxMessage, setInboxMessage] = useState("");
  const [sendMessage, setSendMessage] = useState("");
  const [recipientSubjectId, setRecipientSubjectId] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<NotificationItem["category"]>("academic");
  const [sending, setSending] = useState(false);
  const [markingIds, setMarkingIds] = useState<Set<string>>(() => new Set());
  const requestEpoch = useRef(0);
  const consumedCursors = useRef(new Set<string>());

  const refresh = useCallback(async () => {
    const epoch = ++requestEpoch.current;
    setLoadingMore(false);
    consumedCursors.current.clear();
    setSending(false);
    setMarkingIds(new Set());
    setState("loading");
    setItems([]);
    setUnreadCount(0);
    setNextCursor(null);
    setInboxMessage("");
    try {
      const result: unknown = await request("/notifications/me?limit=25");
      if (epoch !== requestEpoch.current) return;
      if (!isInbox(result)) throw new Error("The notification inbox response failed validation.");
      setItems(result.items);
      setUnreadCount(result.unreadCount);
      setNextCursor(result.nextCursor);
      setState("ready");
    } catch (error) {
      if (epoch !== requestEpoch.current) return;
      setItems([]);
      setUnreadCount(0);
      setNextCursor(null);
      setInboxMessage(error instanceof Error ? error.message : "The notification inbox is unavailable.");
      setState("unavailable");
    }
  }, [request]);

  const loadMore = async () => {
    if (!nextCursor || loadingMore || state !== "ready") return;
    const epoch = requestEpoch.current;
    if (consumedCursors.current.has(nextCursor)) {
      setNextCursor(null);
      setInboxMessage("The notification service returned a repeated page cursor. Pagination has stopped to prevent duplicate or looping results.");
      return;
    }
    setLoadingMore(true);
    setInboxMessage("");
    try {
      const result: unknown = await request(`/notifications/me?limit=25&cursor=${encodeURIComponent(nextCursor)}`);
      if (epoch !== requestEpoch.current) return;
      if (!isInbox(result)) throw new Error("The next notification page failed response validation.");
      if (isNotificationCursorCycle(consumedCursors.current, nextCursor, result.nextCursor)) {
        throw new Error("NOTIFICATION_CURSOR_CYCLE");
      }
      const mergedItems = mergeNotificationPage(items, result.items);
      setItems(mergedItems);
      consumedCursors.current.add(nextCursor);
      setUnreadCount(result.unreadCount);
      setNextCursor(result.nextCursor);
    } catch (error) {
      if (epoch !== requestEpoch.current) return;
      if (error instanceof Error && (error.message === "NOTIFICATION_CURSOR_CYCLE" || error.message === "NOTIFICATION_DUPLICATE_PAGE_ITEM")) {
        setNextCursor(null);
        setInboxMessage("The notification service returned an inconsistent page sequence. Pagination has stopped; refresh the inbox before continuing.");
      } else {
        setInboxMessage(error instanceof Error ? error.message : "More notifications could not be loaded.");
      }
    } finally {
      if (epoch === requestEpoch.current) setLoadingMore(false);
    }
  };

  useEffect(() => {
    void refresh();
    const tenantChanged = () => {
      consumedCursors.current.clear();
      setItems([]);
      setUnreadCount(0);
      setNextCursor(null);
      setRecipientSubjectId("");
      setTitle("");
      setBody("");
      setSendMessage("");
      void refresh();
    };
    const sessionExpired = () => {
      requestEpoch.current += 1;
      consumedCursors.current.clear();
      setLoadingMore(false);
      setSending(false);
      setMarkingIds(new Set());
      setRecipientSubjectId("");
      setTitle("");
      setBody("");
      setSendMessage("");
      setItems([]);
      setUnreadCount(0);
      setNextCursor(null);
      setInboxMessage("Your session has expired. Sign in again to view notifications.");
      setState("unavailable");
    };
    window.addEventListener("ulms:tenant-context-changed", tenantChanged);
    window.addEventListener("ulms:session-expired", sessionExpired);
    return () => {
      requestEpoch.current += 1;
      window.removeEventListener("ulms:tenant-context-changed", tenantChanged);
      window.removeEventListener("ulms:session-expired", sessionExpired);
    };
  }, [refresh]);

  const markRead = async (item: NotificationItem) => {
    if (markingIds.has(item.notificationId)) return;
    const epoch = requestEpoch.current;
    setMarkingIds(current => new Set(current).add(item.notificationId));
    try {
      const result = await request<{ notificationId: string; readAt: string; alreadyRead: boolean }>(
        `/notifications/me/${encodeURIComponent(item.notificationId)}/read`, { method: "PATCH" }
      );
      if (epoch !== requestEpoch.current) return;
      if (result.notificationId !== item.notificationId || typeof result.readAt !== "string" ||
          !isIsoTimestamp(result.readAt) || typeof result.alreadyRead !== "boolean") {
        throw new Error("The read-state response failed validation.");
      }
      setItems(current => current.map(row => row.notificationId === item.notificationId
        ? { ...row, readAt: result.readAt } : row));
      setUnreadCount(current => Math.max(0, current - (item.readAt === null && !result.alreadyRead ? 1 : 0)));
      setInboxMessage("");
    } catch (error) {
      if (epoch !== requestEpoch.current) return;
      setInboxMessage(error instanceof Error ? error.message : "The notification could not be marked as read.");
    } finally {
      if (epoch === requestEpoch.current) {
        setMarkingIds(current => {
          const next = new Set(current);
          next.delete(item.notificationId);
          return next;
        });
      }
    }
  };

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending) return;
    const epoch = requestEpoch.current;
    setSending(true);
    setSendMessage("");
    try {
      const result: unknown = await request("/notifications", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ recipientSubjectId: recipientSubjectId.trim(), title: title.trim(), body: body.trim(), category })
      });
      if (epoch !== requestEpoch.current) return;
      if (!isCreatedNotification(result)) {
        throw new Error("The notification creation response failed validation.");
      }
      setRecipientSubjectId("");
      setTitle("");
      setBody("");
      setSendMessage(result.deliveryState === "in-app-persisted"
        ? "Notification saved to the recipient's in-app inbox. External delivery is not implied."
        : "The recipient has disabled this category's in-app notifications. Email and push delivery are not currently configured, so no message was delivered.");
    } catch (error) {
      if (epoch !== requestEpoch.current) return;
      setSendMessage(error instanceof Error ? error.message : "The notification could not be created.");
    } finally {
      if (epoch === requestEpoch.current) setSending(false);
    }
  };

  return <div className="workspace-stack">
    <CommunicationPreferencesPanel request={request}/>
    <section className="panel">
      <div className="panel-head">
        <div><h2>Institution inbox</h2><p>Private notifications addressed to your account in the active institution.</p></div>
        <div><strong>{unreadCount}</strong><span> unread</span></div>
      </div>
      {state === "loading" && <p role="status">Loading notifications…</p>}
      {state === "unavailable" && <div className="alert" role="alert">{inboxMessage} This inbox requires an authenticated session and active institution.</div>}
      {state === "ready" && items.length === 0 && <p className="empty-state">Your inbox is empty.</p>}
      {state === "ready" && <ol className="activity-list">
        {items.map(item => <li key={item.notificationId}>
          <div><strong>{item.title}</strong><p>{item.body}</p><small>{item.category} · {new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.createdAt))}</small></div>
          <div>{item.readAt === null
            ? <button type="button" className="btn secondary" onClick={() => void markRead(item)} disabled={markingIds.has(item.notificationId)}>{markingIds.has(item.notificationId) ? "Marking…" : "Mark read"}</button>
            : <span className="pill">Read</span>}</div>
        </li>)}
      </ol>}
      <div className="panel-actions">
        <button type="button" className="btn secondary" onClick={() => void refresh()} disabled={state === "loading" || loadingMore}>Refresh inbox</button>
        {nextCursor && <button type="button" className="btn secondary" onClick={() => void loadMore()} disabled={loadingMore}>{loadingMore ? "Loading…" : "Load more"}</button>}
      </div>
      {inboxMessage && <p className="alert" role="status">{inboxMessage}</p>}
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
      {sendMessage && <p className="alert" role="status">{sendMessage}</p>}
      <p className="muted">This slice persists in-app inbox messages and saves channel preferences. Email, SMS, push delivery, receipts, retries and dead-letter recovery are separate integrations; preferences are not yet enforced by dispatch adapters.</p>
    </section>
  </div>;
}
