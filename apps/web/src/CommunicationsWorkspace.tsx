import { useMemo, useState } from "react";
import CommunicationsNoticeWorkspace from "./CommunicationsNoticeWorkspace";
type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;
const identifier = /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/;
const placeholder = /{{\s*([^{}\s]+)\s*}}/g;
export default function CommunicationsWorkspace({ request }: { request: ApiRequest }) {
  const [tab, setTab] = useState<"notices" | "templates">("notices");
  const [templateId, setTemplateId] = useState("academic.result-released");
  const [locale, setLocale] = useState("en");
  const [subject, setSubject] = useState("Your results are available");
  const [body, setBody] = useState("Hello {{studentName}}, your results for {{termName}} are now available.");
  const [values, setValues] = useState<Record<string, string>>({ studentName: "Student", termName: "Semester 1" });
  const variables = useMemo(() => [...new Set([...subject.matchAll(placeholder), ...body.matchAll(placeholder)].map(match => match[1]))].sort(), [subject, body]);
  const normalizedLocale = useMemo(() => {
    try { return Intl.getCanonicalLocales(locale.trim())[0] ?? ""; } catch { return ""; }
  }, [locale]);
  const valid = identifier.test(templateId) && Boolean(normalizedLocale) && subject.trim().length > 0 && body.trim().length > 0 &&
    variables.every(name => identifier.test(name)) && variables.every(name => values[name]?.trim().length > 0);
  const render = (source: string) => source.replace(placeholder, (_match, name: string) => values[name]?.trim() ?? "⟦" + name + "⟧");
  return <div className="workspace-stack">
    <section className="panel">
      <div className="panel-head"><div><p className="eyebrow">COMMUNICATIONS · AUTHORING</p><h2>Communication centre</h2><p>Manage tenant notices and prepare localized message templates.</p></div></div>
      <div className="row-actions" role="tablist" aria-label="Communications workspaces">
        <button type="button" role="tab" aria-selected={tab === "notices"} className={tab === "notices" ? "btn primary" : "btn secondary"} onClick={() => setTab("notices")}>Notices</button>
        <button type="button" role="tab" aria-selected={tab === "templates"} className={tab === "templates" ? "btn primary" : "btn secondary"} onClick={() => setTab("templates")}>Templates</button>
      </div>
    </section>
    {tab === "notices" ? <CommunicationsNoticeWorkspace request={request}/> : <div className="workspace-stack">
      <section className="panel">
        <div className="panel-head"><div><h2>Localized template composer</h2><p>Build and preview a plain-text template. This composer is a local draft; it does not persist, approve, publish or deliver templates.</p></div><span className="pill">Local draft</span></div>
        <div className="calendar-register-filters">
          <label>Template key<input value={templateId} maxLength={100} onChange={event => setTemplateId(event.target.value)} aria-describedby="template-key-help"/></label>
          <label>Locale (BCP 47)<input value={locale} maxLength={64} onChange={event => setLocale(event.target.value)} aria-describedby="template-locale-help"/></label>
        </div>
        <p id="template-key-help" className="inline-note">Use a stable lowercase key, for example academic.result-released.</p>
        <p id="template-locale-help" className="inline-note">Canonical locale: {normalizedLocale || "Enter a valid BCP 47 locale."}</p>
        <label>Subject<input value={subject} maxLength={200} onChange={event => setSubject(event.target.value)}/></label>
        <label>Message body<textarea rows={7} maxLength={10000} value={body} onChange={event => setBody(event.target.value)}/></label>
        <h3>Template variables</h3>
        {variables.length ? <div className="workspace-shortcut-grid">{variables.map(name => <label key={name}>{name}<input value={values[name] ?? ""} maxLength={500} onChange={event => setValues(current => ({...current, [name]: event.target.value}))}/></label>)}</div> : <p className="inline-note">Add placeholders such as {"{{studentName}}"} to define variables.</p>}
        <p className="inline-note" role="status">{valid ? "Template key, locale and required preview values are valid." : "Complete the template key, locale, content and all variable values to preview."}</p>
      </section>
      <section className="panel">
        <div className="panel-head"><div><h2>Rendered preview</h2><p>{templateId} · {normalizedLocale || "Invalid locale"}</p></div></div>
        {valid ? <><h3>{render(subject)}</h3><p className="template-preview-body">{render(body)}</p></> : <p className="empty">A preview is available after validation succeeds.</p>}
        <p className="inline-note">Persistence, immutable versioning, approval, tenant-scoped API access and channel-safe delivery are not yet connected. No send or publish action is exposed here.</p>
      </section>
    </div>}
  </div>;
}
