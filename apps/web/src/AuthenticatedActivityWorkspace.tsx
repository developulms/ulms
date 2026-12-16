import { useCallback, useEffect, useState } from "react";

type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;
type ActivityItem = {
  eventId: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  occurredAt: string;
};
type ActivityResponse = { items: ActivityItem[]; limit: number };

function isActivityResponse(value: unknown): value is ActivityResponse {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return Array.isArray(record.items) && typeof record.limit === "number" &&
    record.items.every(item => {
      if (!item || typeof item !== "object") return false;
      const row = item as Record<string, unknown>;
      return typeof row.eventId === "string" && typeof row.eventType === "string" &&
        typeof row.aggregateType === "string" && typeof row.aggregateId === "string" &&
        typeof row.occurredAt === "string" && Number.isFinite(Date.parse(row.occurredAt));
    });
}

function label(value: string): string {
  return value.split(/[._-]+/).filter(Boolean).map(part => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

export default function AuthenticatedActivityWorkspace({ request }: { request: ApiRequest }) {
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "unavailable">("loading");
  const [message, setMessage] = useState("");
  const load = useCallback(async () => {
    setState("loading");
    setMessage("");
    try {
      const result: unknown = await request("/activity/me?limit=25");
      if (!isActivityResponse(result)) throw new Error("The activity response failed validation.");
      setItems(result.items);
      setState("ready");
    } catch (error) {
      setItems([]);
      setMessage(error instanceof Error ? error.message : "Activity is unavailable.");
      setState("unavailable");
    }
  }, [request]);
  useEffect(() => { void load(); }, [load]);

  return <div className="panel activity-panel">
    <div className="panel-head">
      <div><h2>Recent activity</h2><p>Actions recorded for your account in the active institution.</p></div>
      <button type="button" className="btn secondary" onClick={() => void load()} disabled={state === "loading"}>{state === "loading" ? "Refreshing…" : "Refresh"}</button>
    </div>
    {state === "loading" && <p role="status">Loading your activity…</p>}
    {state === "unavailable" && <div className="alert" role="alert">{message} This feed requires an authenticated session, an active institution and an available tenant activity service.</div>}
    {state === "ready" && items.length === 0 && <p className="empty-state">No activity has been recorded for this account in the active institution yet.</p>}
    {state === "ready" && items.length > 0 && <ol className="activity-list">
      {items.map(item => <li key={item.eventId}>
        <div><strong>{label(item.eventType)}</strong><p>{label(item.aggregateType)} · {item.aggregateId}</p></div>
        <time dateTime={item.occurredAt}>{new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.occurredAt))}</time>
      </li>)}
    </ol>}
  </div>;
}
