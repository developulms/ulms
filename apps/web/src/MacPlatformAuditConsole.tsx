import { useEffect, useRef, useState } from 'react';
import { isMacAuditEventPage } from './mac-audit-event-contract.mjs';

function localDateTimeValue(value: Date): string {
  return new Date(value.getTime() - value.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '/api';

type AuditEvent = {
  eventId: string; occurredAt: string; action: string; outcome: string;
  actorId?: string; operation?: string; targetType?: string; targetId?: string;
  reasonCode?: string; requestId?: string; integrityVerified: boolean;
};
export function MacPlatformAuditConsole({ accessToken }: { accessToken?: string }) {
  const [from, setFrom] = useState(() => localDateTimeValue(new Date(Date.now() - 24 * 60 * 60 * 1000)));
  const [to, setTo] = useState(() => localDateTimeValue(new Date()));
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [cursor, setCursor] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const visibleEvents = events.filter(event => [event.eventId, event.action, event.outcome, event.actorId ?? "", event.operation ?? "", event.targetType ?? "", event.targetId ?? "", event.reasonCode ?? "", event.requestId ?? ""].join(" ").toLocaleLowerCase().includes(normalizedQuery));
  const requestSequence = useRef(0);
  const exportSequence = useRef(0);
  useEffect(() => () => { requestSequence.current += 1; exportSequence.current += 1; }, [accessToken]);
  const load = async (afterEventId?: string) => {
    const sequence = ++requestSequence.current;
    if (!accessToken) { setEvents([]); setCursor(undefined); setError('A verified MAC OIDC session is required.'); setBusy(false); return; }
    const start = new Date(from), end = new Date(to);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start ||
      end.getTime() - start.getTime() > 31 * 86400000) {
      setError('Choose a valid date range no longer than 31 days.'); return;
    }
    setBusy(true); setError(''); setNotice('');
    try {
      const params = new URLSearchParams({ from: start.toISOString(), to: end.toISOString(), limit: '50' });
      if (afterEventId) params.set('afterEventId', afterEventId);
      const response = await fetch(API_BASE + '/platform/mac/audit/events?' + params.toString(), {
        headers: { Authorization: 'Bearer ' + accessToken, Accept: 'application/json' },
        credentials: 'omit', cache: 'no-store',
      });
      if (sequence !== requestSequence.current) return;
      if (response.status === 401 || response.status === 403) throw new Error('Access denied. A platform audit-read grant and recent MFA are required.');
      if (!response.ok) throw new Error('Platform audit events are unavailable (' + response.status + ').');
      const result: unknown = await response.json();
      if (sequence !== requestSequence.current) return;
      if (!isMacAuditEventPage(result)) throw new Error('The API returned an invalid audit event page.');
      setEvents(current => {
        if (!afterEventId) return result.items;
        const known = new Set(current.map(event => event.eventId));
        return [...current, ...result.items.filter(event => !known.has(event.eventId))];
      });
      setCursor(result.nextCursor ?? undefined);
      setNotice('Audit events loaded. Each event displays whether its stored integrity hash could be verified.');
    } catch (cause) {
      if (sequence !== requestSequence.current) return;
      setEvents(current => afterEventId ? current : []);
      setError(cause instanceof Error ? cause.message : 'Audit query failed.');
    } finally { if (sequence === requestSequence.current) setBusy(false); }
  };
  const exportEvents = async () => {
    const sequence = ++exportSequence.current;
    const requestedFrom = from;
    const requestedTo = to;
    if (!accessToken) { setError('A verified MAC OIDC session is required.'); return; }
    const start = new Date(requestedFrom), end = new Date(requestedTo);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start ||
      end.getTime() - start.getTime() > 31 * 86400000) {
      setError('Choose a valid date range no longer than 31 days.'); return;
    }
    setExporting(true); setError(''); setNotice('');
    try {
      const params = new URLSearchParams({ from: start.toISOString(), to: end.toISOString(), limit: '500' });
      const response = await fetch(API_BASE + '/platform/mac/audit/events/export?' + params.toString(), {
        headers: { Authorization: 'Bearer ' + accessToken, Accept: 'application/json' },
        credentials: 'omit', cache: 'no-store',
      });
      if (response.status === 401 || response.status === 403) throw new Error('Export denied. A separate platform audit-export grant and recent MFA are required.');
      if (sequence !== exportSequence.current) return;
      if (!response.ok) throw new Error('Platform audit export is unavailable (' + response.status + ').');
      const result: unknown = await response.json();
      if (sequence !== exportSequence.current) return;
      if (!result || typeof result !== 'object' || Array.isArray(result) ||
        !Array.isArray((result as { items?: unknown }).items) ||
        (result as { items: unknown[] }).items.length > 500 ||
        !(result as { items: unknown[] }).items.every(item => isMacAuditEventPage({ items: [item], nextCursor: null })) ||
        !((result as { nextCursor?: unknown }).nextCursor === null ||
          (typeof (result as { nextCursor?: unknown }).nextCursor === 'string'))) {
        throw new Error('The API returned an invalid audit export page.');
      }
      const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url; link.download = 'ulms-platform-audit-export.json';
      link.click(); URL.revokeObjectURL(url);
      setNotice((result as { nextCursor: string | null }).nextCursor
        ? 'The first 500 events were exported. More events remain; use a narrower date range for a complete export.'
        : 'Audit export downloaded.');
    } catch (cause) {
      if (sequence !== exportSequence.current) return;
      setError(cause instanceof Error ? cause.message : 'Audit export failed.');
    } finally { if (sequence === exportSequence.current) setExporting(false); }
  };
  return <main className="mac-shell">
    <header className="mac-header"><div><p className="eyebrow">ULMS · Master Admin Console</p>
      <h1>Platform audit events</h1><p className="mac-muted">Read-only platform security and administrator event history with per-event integrity status.</p></div>
    </header>
    {!accessToken && <div className="mac-alert">Sign in with a verified platform administrator OIDC session. Recent MFA and the audit-read grant are required.</div>}
    {error && <div className="mac-alert mac-error" role="alert">{error}</div>}
    {notice && <div className="mac-alert" role="status">{notice}</div>}
    <section className="mac-panel"><h2>Bounded event search</h2>
      <p className="mac-muted">UTC time range, maximum 31 days per query, 50 events per page. Per-event integrity status is checked and displayed; legacy records may be unverified.</p>
      <div className="mac-policy-grid">
        <label className="mac-field">From (device local time; submitted as UTC)<input type="datetime-local" value={from} onChange={e => { requestSequence.current += 1; exportSequence.current += 1; setFrom(e.target.value); setEvents([]); setCursor(undefined); setBusy(false); setExporting(false); setError(""); setNotice(""); }} /></label>
        <label className="mac-field">To (device local time; submitted as UTC)<input type="datetime-local" value={to} onChange={e => { requestSequence.current += 1; exportSequence.current += 1; setTo(e.target.value); setEvents([]); setCursor(undefined); setBusy(false); setExporting(false); setError(""); setNotice(""); }} /></label>
      </div>
      <div className="mac-actions"><button type="button" disabled={busy || exporting || !accessToken} onClick={() => { setEvents([]); setCursor(undefined); void load(); }}>{busy ? 'Loading…' : 'Search audit events'}</button><button type="button" disabled={busy || exporting || !accessToken} onClick={() => void exportEvents()}>{exporting ? 'Exporting…' : 'Export up to 500 events'}</button></div>
    </section>
    <section className="mac-panel"><div className="mac-section-heading"><div><h2>Event results</h2><p className="mac-muted">{visibleEvents.length} of {events.length} events currently loaded</p></div></div>
      <label className="mac-field">Search loaded events<input type="search" aria-label="Search loaded platform audit events" placeholder="Search action, actor, target, request or event ID…" value={query} onChange={event => setQuery(event.target.value)}/></label>
      <p className="mac-muted" role="status" aria-live="polite">Showing {visibleEvents.length} of {events.length} loaded events. Search covers only pages already loaded from the server.</p>
      {(query) && <button type="button" disabled={busy} onClick={() => setQuery("")}>Clear search</button>}
      {events.length === 0 && <p className="mac-muted">No events loaded for the selected range.</p>}
      {events.length > 0 && visibleEvents.length === 0 && <p className="mac-muted">No loaded events match this search.</p>}
      <div className="mac-dataset-list">{visibleEvents.map(event => <article className="mac-dataset" key={event.eventId}>
        <div className="mac-dataset-top"><strong>{event.action}</strong><span className="mac-count">{event.outcome}</span></div>
        <p className="mac-muted">{new Date(event.occurredAt).toLocaleString()} · {event.operation ?? event.reasonCode ?? '—'}</p>
        <p className="mac-id">Actor: {event.actorId ?? 'Unattributed'} · Target: {event.targetType ?? '—'} / {event.targetId ?? '—'}</p>
        <p className="mac-id">Event: {event.eventId}{event.requestId ? ' · Request: ' + event.requestId : ''}</p>
        <p className="mac-muted">{event.integrityVerified ? 'Integrity hash verified' : 'Legacy or unsupported integrity record — not verified'}</p>
      </article>)}</div>
      {cursor && <button type="button" disabled={busy} onClick={() => void load(cursor)}>Load next page</button>}
    </section>
    <p className="mac-footnote">Export requires a separate audit.export grant and is limited to 500 events per request. This workspace does not edit or delete audit records. Raw tokens, request bodies and integrity hashes are never displayed. Legacy events without a supported integrity hash are explicitly marked unverified. Audit access attempts are themselves recorded.</p>
  </main>;
}
