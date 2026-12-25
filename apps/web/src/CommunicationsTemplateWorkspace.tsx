import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;
type Template = {
  _id: string; tenantId: string; code: string; name: string; locale: string; status: "active" | "retired";
  currentPublishedVersion: number | null; updatedAt: string;
};
type TemplateVersion = {
  _id: string; tenantId: string; templateId: string; version: number; subject: string; body: string;
  variables: string[]; status: "draft" | "published"; createdAt: string; updatedAt: string; publishedAt: string | null;
};
type LoadState = "idle" | "loading" | "ready" | "unauthorized" | "unavailable";

function isTemplate(value: unknown): value is Template {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return typeof item._id === "string" && typeof item.tenantId === "string" &&
    typeof item.code === "string" && typeof item.name === "string" && typeof item.locale === "string" &&
    (item.status === "active" || item.status === "retired") &&
    (item.currentPublishedVersion === null || Number.isInteger(item.currentPublishedVersion)) &&
    typeof item.updatedAt === "string" && Number.isFinite(Date.parse(item.updatedAt));
}

function isTemplateVersion(value: unknown): value is TemplateVersion {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return typeof item._id === "string" && typeof item.tenantId === "string" &&
    typeof item.templateId === "string" && Number.isInteger(item.version) &&
    typeof item.subject === "string" && typeof item.body === "string" &&
    Array.isArray(item.variables) && item.variables.every(entry => typeof entry === "string") &&
    (item.status === "draft" || item.status === "published") &&
    typeof item.createdAt === "string" && Number.isFinite(Date.parse(item.createdAt)) &&
    typeof item.updatedAt === "string" && Number.isFinite(Date.parse(item.updatedAt)) &&
    (item.publishedAt === null || typeof item.publishedAt === "string");
}

function splitValues(value: string): string[] {
  return [...new Set(value.split(",").map(entry => entry.trim()).filter(Boolean))];
}

export default function CommunicationsTemplateWorkspace({ request }: { request: ApiRequest }) {
  const sequence = useRef(0);
  const mutation = useRef(0);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [versions, setVersions] = useState<TemplateVersion[]>([]);
  const [selected, setSelected] = useState<Template | null>(null);
  const [state, setState] = useState<LoadState>("idle");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [versionOpen, setVersionOpen] = useState(false);
  const [newVersionOpen, setNewVersionOpen] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [locale, setLocale] = useState("en-GB");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [variables, setVariables] = useState("");

  const load = useCallback(async () => {
    const current = ++sequence.current;
    setState("loading"); setMessage("");
    try {
      const result: unknown = await request<unknown>("/communications/templates");
      if (current !== sequence.current) return;
      if (!Array.isArray(result) || result.length > 100 || !result.every(isTemplate)) throw new Error("INVALID_RESPONSE");
      setTemplates(result); setState("ready");
    } catch (error) {
      if (current !== sequence.current) return;
      setTemplates([]);
      setState(error instanceof Error && error.message === "AUTH" ? "unauthorized" : "unavailable");
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "Your session or communications.template.read permission is missing."
        : "The tenant template registry could not be loaded. No sample templates are displayed.");
    }
  }, [request]);

  useEffect(() => {
    void load();
    return () => { sequence.current += 1; mutation.current += 1; };
  }, [load]);

  function resetContent() {
    setSubject(""); setBody(""); setVariables("");
  }

  async function refreshSelected(templateId: string) {
    const result: unknown = await request<unknown>("/communications/templates");
    if (!Array.isArray(result) || !result.every(isTemplate)) throw new Error("INVALID_RESPONSE");
    setTemplates(result);
    const current = result.find(item => item._id === templateId);
    if (current) setSelected(current);
  }

  async function createTemplate(event: FormEvent) {
    event.preventDefault();
    const variableList = splitValues(variables);
    if (!code.trim() || !name.trim() || !subject.trim() || !body.trim()) {
      setMessage("Complete the template code, name, subject and body.");
      return;
    }
    const current = ++mutation.current;
    setSaving(true); setMessage("");
    try {
      const result: unknown = await request<unknown>("/communications/templates", {
        method: "POST",
        body: JSON.stringify({ code: code.trim(), name: name.trim(), locale, subject: subject.trim(), body: body.trim(), variables: variableList })
      });
      if (!result || typeof result !== "object" || !isTemplate((result as Record<string, unknown>).template) ||
          !isTemplateVersion((result as Record<string, unknown>).version)) throw new Error("INVALID_RESPONSE");
      if (current !== mutation.current) return;
      setCreateOpen(false); setCode(""); setName(""); setLocale("en-GB"); resetContent();
      await load();
      if (current === mutation.current) setMessage("Template created with draft version 1. Publish it only after review.");
    } catch (error) {
      if (current !== mutation.current) return;
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "You are not authorized to manage communication templates."
        : "Template creation failed. Check the unique code/locale and declared placeholders.");
    } finally { if (current === mutation.current) setSaving(false); }
  }

  async function openVersions(template: Template) {
    const current = ++sequence.current;
    setSelected(template); setVersions([]); setVersionOpen(false); setNewVersionOpen(false); setMessage("");
    try {
      const result: unknown = await request<unknown>("/communications/templates/" + encodeURIComponent(template._id) + "/versions");
      if (current !== sequence.current) return;
      if (!Array.isArray(result) || result.length > 100 || !result.every(isTemplateVersion) ||
          result.some(item => item.templateId !== template._id)) throw new Error("INVALID_RESPONSE");
      setVersions(result); setVersionOpen(true);
    } catch (error) {
      if (current !== sequence.current) return;
      setSelected(null);
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "Template version read permission is required."
        : "Template version history could not be loaded.");
    }
  }

  async function addVersion(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    const current = ++mutation.current;
    setSaving(true); setMessage("");
    try {
      const result: unknown = await request<unknown>("/communications/templates/" + encodeURIComponent(selected._id) + "/versions", {
        method: "POST",
        body: JSON.stringify({
          subject: subject.trim(), body: body.trim(), variables: splitValues(variables),
          expectedUpdatedAt: selected.updatedAt
        })
      });
      if (!isTemplateVersion(result) || result.templateId !== selected._id) throw new Error("INVALID_RESPONSE");
      if (current !== mutation.current) return;
      resetContent();
      setNewVersionOpen(false);
      await refreshSelected(selected._id);
      const history: unknown = await request<unknown>("/communications/templates/" + encodeURIComponent(selected._id) + "/versions");
      if (Array.isArray(history) && history.every(isTemplateVersion)) setVersions(history);
      setMessage("Draft template version " + result.version + " created. Earlier versions remain in history.");
    } catch (error) {
      if (current !== mutation.current) return;
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "You are not authorized to create template versions."
        : "A new version could not be created. Reload the template before retrying.");
    } finally { if (current === mutation.current) setSaving(false); }
  }

  async function publishVersion(version: TemplateVersion) {
    if (!selected || version.status !== "draft") return;
    const current = ++mutation.current;
    setSaving(true); setMessage("");
    try {
      const result: unknown = await request<unknown>(
        "/communications/templates/" + encodeURIComponent(selected._id) + "/versions/" + version.version + "/publish",
        { method: "POST", body: JSON.stringify({ expectedUpdatedAt: selected.updatedAt }) }
      );
      if (!isTemplateVersion(result) || result.version !== version.version || result.status !== "published") throw new Error("INVALID_RESPONSE");
      if (current !== mutation.current) return;
      await refreshSelected(selected._id);
      const history: unknown = await request<unknown>("/communications/templates/" + encodeURIComponent(selected._id) + "/versions");
      if (Array.isArray(history) && history.every(isTemplateVersion)) setVersions(history);
      setMessage("Version " + version.version + " is now the published template version.");
    } catch (error) {
      if (current !== mutation.current) return;
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "You are not authorized to publish template versions."
        : "Template publication failed. Refresh the template and review its current version.");
    } finally { if (current === mutation.current) setSaving(false); }
  }

  if (state === "loading" || state === "idle") return <section className="panel loading">Loading tenant communication templates…</section>;
  if (state !== "ready") return <section className="panel"><div className="empty"><h2>{state === "unauthorized" ? "Template access required" : "Template registry unavailable"}</h2><p>{message}</p></div><div className="center"><button type="button" className="btn secondary" onClick={() => void load()}>Retry</button></div></section>;

  return <div className="workspace-stack">
    <section className="panel">
      <div className="panel-head"><div><p className="eyebrow">COMMUNICATIONS · CONTENT GOVERNANCE</p><h2>Communication templates</h2><p>Manage localized templates, declared variables and immutable version history.</p></div><button type="button" className="btn primary" onClick={() => { resetContent(); setCreateOpen(true); }} disabled={saving}>＋ New template</button></div>
      {message && <p className="alert" role="status">{message}</p>}
      <div className="faculty-discovery-controls"><span className="faculty-result-count">{templates.length} template(s) loaded</span><button type="button" className="btn secondary" onClick={() => void load()} disabled={saving}>↻ Refresh</button></div>
    </section>
    {createOpen && <form className="panel form-panel" onSubmit={createTemplate}>
      <div className="panel-head"><div><h2>Create communication template</h2><p>Creation starts an unpublished draft version.</p></div><button type="button" className="btn secondary" onClick={() => setCreateOpen(false)} disabled={saving}>Cancel</button></div>
      <label>Template code<input required maxLength={64} value={code} onChange={event => setCode(event.target.value)} placeholder="enrolment-confirmation" /></label>
      <label>Template name<input required maxLength={120} value={name} onChange={event => setName(event.target.value)} /></label>
      <label>Locale<input required value={locale} onChange={event => setLocale(event.target.value)} placeholder="en-GB" /></label>
      <label>Subject<input required maxLength={200} value={subject} onChange={event => setSubject(event.target.value)} placeholder="Welcome {{studentName}}" /></label>
      <label>Body<textarea required rows={6} maxLength={8000} value={body} onChange={event => setBody(event.target.value)} /></label>
      <label>Declared variables, comma separated<input value={variables} onChange={event => setVariables(event.target.value)} placeholder="studentName, reference" /></label>
      <p className="inline-note">Every {"{{variableName}}"} placeholder must be declared. Templates are not sent automatically; notice delivery integration is a separate acceptance gate.</p>
      <button type="submit" className="btn primary" disabled={saving}>{saving ? "Saving…" : "Create draft template"}</button>
    </form>}
    <section className="panel table-panel">
      <div className="panel-head"><div><h2>Template register</h2><p>Published version is explicit; draft versions are never selected for delivery.</p></div></div>
      {templates.length === 0 ? <div className="empty"><h3>No templates found</h3><p>Create a localized template to begin.</p></div> :
        <div className="workspace-shortcut-grid">{templates.map(template => <article className="workspace-shortcut" key={template._id}>
          <div className="panel-head"><strong>{template.name}</strong><span className="pill">{template.locale}</span></div>
          <p>{template.code}</p>
          <small>{template.currentPublishedVersion ? "Published version " + template.currentPublishedVersion : "No published version"}</small>
          <button type="button" className="btn secondary" onClick={() => void openVersions(template)} disabled={saving}>Manage versions</button>
        </article>)}</div>}
    </section>
    {selected && versionOpen && <section className="panel">
      <div className="panel-head"><div><h2>Version history · {selected.name}</h2><p>Published versions are immutable. New edits create a new draft version.</p></div><button type="button" className="btn secondary" onClick={() => { sequence.current += 1; setSelected(null); setVersionOpen(false); setNewVersionOpen(false); }} disabled={saving}>Close</button></div>
      <button type="button" className="btn primary" onClick={() => { resetContent(); setNewVersionOpen(true); }} disabled={saving}>＋ New version</button>
      {versions.map(version => <article className="workspace-shortcut" key={version._id}>
        <div className="panel-head"><strong>Version {version.version}</strong><span className="pill">{version.status}</span></div>
        <p>{version.subject}</p><small>{version.variables.length} declared variable(s) · Updated {new Date(version.updatedAt).toLocaleString()}</small>
        {version.status === "draft" && <button type="button" className="btn secondary" onClick={() => void publishVersion(version)} disabled={saving}>Publish version</button>}
      </article>)}
      {newVersionOpen && <form className="form-panel" onSubmit={addVersion}>
        <label>Subject<input required maxLength={200} value={subject} onChange={event => setSubject(event.target.value)} /></label>
        <label>Body<textarea required rows={5} maxLength={8000} value={body} onChange={event => setBody(event.target.value)} /></label>
        <label>Declared variables, comma separated<input value={variables} onChange={event => setVariables(event.target.value)} /></label>
        <div className="row-actions"><button type="button" className="btn secondary" onClick={() => setNewVersionOpen(false)} disabled={saving}>Cancel</button><button type="submit" className="btn primary" disabled={saving}>Create draft version</button></div>
      </form>}
    </section>}
  </div>;
}
