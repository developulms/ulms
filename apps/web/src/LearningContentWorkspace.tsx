import { useCallback, useEffect, useRef, useState } from "react";
import { parseActiveLearningOfferings } from "./learning-offerings.mjs";

type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;
type ContentType = "document" | "link" | "video" | "file";
type ContentItem = {
  _id: string; courseOfferingId: string; contentType: ContentType; title: string;
  status: "draft" | "published" | "archived"; currentPublishedVersion: number | null;
  published: ContentVersion | null; draft: ContentVersion | null; createdAt: string; updatedAt: string;
};
type ContentVersion = {
  _id: string; contentId: string; version: number; body: string; resourceUrl: string | null;
  status: "draft" | "published" | "superseded"; createdBy: string; createdAt: string; publishedAt: string | null;
};
const types: ContentType[] = ["document", "link", "video", "file"];
function isVersion(value: unknown): value is ContentVersion {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return typeof row._id === "string" && typeof row.contentId === "string" && Number.isInteger(row.version) &&
    typeof row.body === "string" && (row.resourceUrl === null || typeof row.resourceUrl === "string") &&
    ["draft", "published", "superseded"].includes(String(row.status)) && typeof row.createdBy === "string" &&
    typeof row.createdAt === "string" && (row.publishedAt === null || typeof row.publishedAt === "string");
}
function isItem(value: unknown): value is ContentItem {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return typeof row._id === "string" && typeof row.courseOfferingId === "string" &&
    types.includes(row.contentType as ContentType) && typeof row.title === "string" &&
    ["draft", "published", "archived"].includes(String(row.status)) &&
    (row.currentPublishedVersion === null || Number.isInteger(row.currentPublishedVersion)) &&
    (row.published === null || isVersion(row.published)) && (row.draft === null || isVersion(row.draft)) &&
    typeof row.createdAt === "string" && typeof row.updatedAt === "string";
}
function isList(value: unknown): value is { items: ContentItem[]; limit: number } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return Number.isInteger(row.limit) && Array.isArray(row.items) &&
    row.items.length <= Number(row.limit) && row.items.every(isItem);
}
export default function LearningContentWorkspace({ request }: { request: ApiRequest }) {
  const sequence = useRef(0);
  const mutation = useRef(0);
  const [offerings, setOfferings] = useState<Array<{_id:string;code?:string;title?:string;status:string}>>([]);
  const [offeringId, setOfferingId] = useState("");
  const [items, setItems] = useState<ContentItem[]>([]);
  const [selected, setSelected] = useState("");
  const [versions, setVersions] = useState<ContentVersion[]>([]);
  const [contentType, setContentType] = useState<ContentType>("document");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [resourceUrl, setResourceUrl] = useState("");
  const [revisionTitle, setRevisionTitle] = useState("");
  const [revisionBody, setRevisionBody] = useState("");
  const [revisionUrl, setRevisionUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const current = ++sequence.current;
    if (!offeringId) { setItems([]); setSelected(""); setVersions([]); setLoading(false); return; }
    setLoading(true); setMessage("");
    try {
      const result: unknown = await request("/learning/content?courseOfferingId=" + encodeURIComponent(offeringId));
      if (current !== sequence.current) return;
      if (!isList(result) || result.items.some(item => item.courseOfferingId !== offeringId)) throw new Error("INVALID_RESPONSE");
      setItems(result.items);
      setSelected(previous => result.items.some(item => item._id === previous) ? previous : "");
      setVersions([]);
    } catch (error) {
      if (current !== sequence.current) return;
      setItems([]);
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "Learning content read permission is required."
        : "Learning content could not be verified. No sample content is displayed.");
    } finally { if (current === sequence.current) setLoading(false); }
  }, [request, offeringId]);

  useEffect(() => {
    let active = true;
    void request("/academic/course-offerings?status=active&limit=100").then((value: unknown) => {
      if (!active) return;
      const parsed = parseActiveLearningOfferings(value);
      if (!parsed.valid) throw new Error("INVALID_RESPONSE");
      setOfferings(parsed.items);
      setOfferingId(previous => parsed.items.some(item => item._id === previous) ? previous : parsed.items[0]?._id ?? "");
    }).catch(() => { if (active) { setOfferings([]); setMessage("Verified active course offerings are unavailable."); } });
    return () => { active = false; sequence.current += 1; mutation.current += 1; };
  }, [request]);
  useEffect(() => { void load(); }, [load]);

  async function loadVersions(id: string) {
    setSelected(id); setVersions([]); setMessage("");
    try {
      const result: unknown = await request("/learning/content/" + encodeURIComponent(id) + "/versions");
      if (!result || typeof result !== "object" || !Array.isArray((result as {items?:unknown}).items) ||
          !(result as {items:unknown[]}).items.every(isVersion)) throw new Error("INVALID_RESPONSE");
      setVersions((result as {items:ContentVersion[]}).items);
    } catch {
      setMessage("Version history is unavailable or you do not have permission to manage this content.");
    }
  }
  async function create() {
    if (!offeringId || title.trim().length === 0 || body.trim().length === 0 ||
        (contentType === "link" && !/^https:\/\//i.test(resourceUrl))) {
      setMessage("Choose an offering, enter a title and content body, and supply an HTTPS URL for link content."); return;
    }
    const current = ++mutation.current; setBusy(true); setMessage("");
    try {
      const result: unknown = await request("/learning/content", { method:"POST", body:JSON.stringify({
        courseOfferingId:offeringId, contentType, title:title.trim(), body:body.trim(),
        ...(resourceUrl.trim()?{resourceUrl:resourceUrl.trim()}:{})
      })});
      if (!result || typeof result !== "object" || !isItem({...result as object, published:null, draft: (result as Record<string, unknown>).draft ?? null})) throw new Error("INVALID_RESPONSE");
      if (current !== mutation.current) return;
      setTitle(""); setBody(""); setResourceUrl("");
      await load(); setMessage("Draft learning content created. Publish it when ready for learners.");
    } catch (error) {
      if (current === mutation.current) setMessage(error instanceof Error && error.message === "AUTH"
        ? "You are not authorized to manage learning content."
        : "Learning content could not be created. Check the offering and content fields.");
    } finally { if (current === mutation.current) setBusy(false); }
  }
  async function revise() {
    const item = items.find(row => row._id === selected);
    if (!item || item.status === "archived" || (!revisionTitle.trim() && !revisionBody.trim() && !revisionUrl.trim())) return;
    const current = ++mutation.current; setBusy(true); setMessage("");
    try {
      await request("/learning/content/" + encodeURIComponent(item._id) + "/versions", { method:"POST", body:JSON.stringify({
        expectedUpdatedAt:item.updatedAt, ...(revisionTitle.trim()?{title:revisionTitle.trim()}:{}),
        ...(revisionBody.trim()?{body:revisionBody.trim()}:{}), ...(revisionUrl.trim()?{resourceUrl:revisionUrl.trim()}:{})
      })});
      if (current !== mutation.current) return;
      setRevisionTitle(""); setRevisionBody(""); setRevisionUrl("");
      await load(); await loadVersions(item._id); setMessage("A new immutable draft revision was created.");
    } catch { if (current === mutation.current) setMessage("Revision was not saved. Reload the content and retry."); }
    finally { if (current === mutation.current) setBusy(false); }
  }
  async function action(id: string, actionName: "publish" | "archive") {
    const current = ++mutation.current; setBusy(true); setMessage("");
    try {
      await request("/learning/content/" + encodeURIComponent(id) + "/" + actionName, {method:"POST"});
      if (current !== mutation.current) return;
      await load(); if (actionName === "publish") await loadVersions(id);
      setMessage(actionName === "publish" ? "The latest content version is published to learners." : "Content archived; its version history is retained.");
    } catch { if (current === mutation.current) setMessage("The content action could not be completed. Refresh and verify permissions and current status."); }
    finally { if (current === mutation.current) setBusy(false); }
  }
  const active = items.find(item => item._id === selected) ?? null;
  return <div className="workspace-stack">
    <section className="panel">
      <div className="panel-head"><div><p className="eyebrow">TEACHING & LEARNING · CONTENT</p><h2>Learning content management</h2><p>Create, revise, publish and retain version history for course materials.</p></div>
        <button type="button" className="btn secondary" onClick={() => void load()} disabled={loading || busy}>↻ Refresh</button></div>
      {message && <p className="alert" role="status">{message}</p>}
      <label>Active course offering<select value={offeringId} onChange={event => { setOfferingId(event.target.value); setSelected(""); setVersions([]); }}><option value="">Select an offering</option>
        {offerings.map(item=><option key={item._id} value={item._id}>{item.code ?? item._id} · {item.title ?? "Course offering"}</option>)}</select></label>
    </section>
    <section className="panel">
      <h2>Create a content draft</h2>
      <div className="faculty-discovery-controls">
        <label>Content type<select value={contentType} onChange={event=>setContentType(event.target.value as ContentType)}>{types.map(type=><option key={type} value={type}>{type}</option>)}</select></label>
        <label>Title<input value={title} onChange={event=>setTitle(event.target.value)} maxLength={200}/></label>
      </div>
      <label>Content body<textarea rows={5} value={body} onChange={event=>setBody(event.target.value)} maxLength={20000} placeholder="Plain-text learning material or instructions"/></label>
      <label>Resource URL (HTTPS)<input value={resourceUrl} onChange={event=>setResourceUrl(event.target.value)} placeholder="https://…"/></label>
      <button type="button" className="btn primary" onClick={()=>void create()} disabled={busy || !offeringId}>Create draft</button>
    </section>
    <section className="panel">
      <div className="panel-head"><div><h2>Course materials</h2><p>{items.length} item(s) · bounded to 200</p></div></div>
      {loading ? <p role="status">Loading course materials…</p> : items.length===0 ? <div className="empty"><h3>No course materials found</h3><p>Verified course materials appear here after they are created.</p></div> :
        <div className="workspace-shortcut-grid">{items.map(item=><article className="workspace-shortcut" key={item._id}>
          <div className="panel-head"><strong>{item.title}</strong><span className="pill">{item.status}</span></div>
          <small>{item.contentType} · Published version {item.currentPublishedVersion ?? "—"}</small>
          <button type="button" className="btn secondary" onClick={()=>void loadVersions(item._id)}>Version history</button>
          {item.status!=="archived" && <button type="button" className="btn secondary" onClick={()=>{setSelected(item._id);setRevisionTitle(item.title);setRevisionBody("");setRevisionUrl("");}}>Prepare revision</button>}
          {item.draft !== null && <button type="button" className="btn primary" disabled={busy} onClick={()=>void action(item._id,"publish")}>Publish latest draft</button>}
          {item.status!=="archived" && <button type="button" className="btn secondary" disabled={busy} onClick={()=>void action(item._id,"archive")}>Archive</button>}
          {item.published && <details><summary>Published content · v{item.published.version}</summary><p>{item.published.body}</p>{item.published.resourceUrl && <a href={item.published.resourceUrl} target="_blank" rel="noreferrer">Open learning resource</a>}</details>}
        </article>)}</div>}
    </section>
    {active && active.status!=="archived" && <section className="panel">
      <h2>Revise {active.title}</h2><p>Each revision creates a new immutable version; the currently published version remains visible until publication.</p>
      <label>New title (optional)<input value={revisionTitle} onChange={event=>setRevisionTitle(event.target.value)} maxLength={200}/></label>
      <label>New body (optional)<textarea rows={4} value={revisionBody} onChange={event=>setRevisionBody(event.target.value)} maxLength={20000}/></label>
      <label>New HTTPS resource URL (optional)<input value={revisionUrl} onChange={event=>setRevisionUrl(event.target.value)}/></label>
      <button type="button" className="btn primary" onClick={()=>void revise()} disabled={busy}>Create immutable revision</button>
    </section>}
    {selected && versions.length>0 && <section className="panel"><h2>Version history</h2>{versions.map(version=><article className="workspace-shortcut" key={version._id}>
      <div className="panel-head"><strong>Version {version.version}</strong><span className="pill">{version.status}</span></div>
      <small>Created {new Date(version.createdAt).toLocaleString()} · {version.publishedAt ? "Published "+new Date(version.publishedAt).toLocaleString() : "Not published"}</small>
      <p>{version.body}</p>
    </article>)}</section>}
  </div>;
}
