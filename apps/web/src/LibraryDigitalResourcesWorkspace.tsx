import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;
type AccessLevel = "open" | "institutional" | "roles";
type DigitalResource = {
  _id: string; catalogRecordId: string; title: string; description: string;
  resourceUrl: string; licenceName: string; licenceExpiresAt: string | null; status: "active";
};
type CatalogRecord = { _id: string; title: string; accessionNumber: string; materialType: string; status: string };
type LoadState = "loading" | "ready" | "unauthorized" | "unavailable";

function isResource(value: unknown): value is DigitalResource {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return typeof row._id === "string" && typeof row.catalogRecordId === "string" &&
    typeof row.title === "string" && typeof row.description === "string" &&
    typeof row.resourceUrl === "string" && row.resourceUrl.startsWith("https://") &&
    typeof row.licenceName === "string" &&
    (row.licenceExpiresAt === null || (typeof row.licenceExpiresAt === "string" && Number.isFinite(Date.parse(row.licenceExpiresAt)))) &&
    row.status === "active";
}
function isResourceList(value: unknown): value is { items: DigitalResource[]; limit: number } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return Number.isInteger(row.limit) && Number(row.limit) >= 1 && Number(row.limit) <= 100 &&
    Array.isArray(row.items) && row.items.length <= Number(row.limit) && row.items.every(isResource);
}
function isCatalogList(value: unknown): value is { items: CatalogRecord[]; limit: number } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return Number.isInteger(row.limit) && Number(row.limit) >= 1 && Number(row.limit) <= 100 &&
    Array.isArray(row.items) && row.items.length <= Number(row.limit) && row.items.every(item =>
      !!item && typeof item === "object" && typeof (item as Record<string, unknown>)._id === "string" &&
      typeof (item as Record<string, unknown>).title === "string" &&
      (item as Record<string, unknown>).materialType === "digital" &&
      (item as Record<string, unknown>).status === "active"
    );
}
function splitRoles(value: string): string[] {
  return [...new Set(value.split(",").map(item => item.trim()).filter(Boolean))];
}

export default function LibraryDigitalResourcesWorkspace({ request }: { request: ApiRequest }) {
  const sequence = useRef(0);
  const mutation = useRef(0);
  const [resources, setResources] = useState<DigitalResource[]>([]);
  const [catalog, setCatalog] = useState<CatalogRecord[]>([]);
  const [state, setState] = useState<LoadState>("loading");
  const [message, setMessage] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [catalogRecordId, setCatalogRecordId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [resourceUrl, setResourceUrl] = useState("");
  const [accessLevel, setAccessLevel] = useState<AccessLevel>("institutional");
  const [allowedRoles, setAllowedRoles] = useState("");
  const [licenceName, setLicenceName] = useState("");
  const [licenceExpiresAt, setLicenceExpiresAt] = useState("");

  const load = useCallback(async () => {
    const current = ++sequence.current;
    setState("loading");
    setMessage("");
    const [availableResult, catalogResult] = await Promise.allSettled([
      request<unknown>("/library/digital-resources/available?limit=100"),
      request<unknown>("/library/catalog?materialType=digital&limit=100")
    ]);
    if (current !== sequence.current) return;
    if (availableResult.status === "fulfilled" && isResourceList(availableResult.value)) {
      setResources(availableResult.value.items);
      setState("ready");
    } else {
      setResources([]);
      const failure = availableResult.status === "rejected" ? availableResult.reason : undefined;
      setState(failure instanceof Error && failure.message === "AUTH" ? "unauthorized" : "unavailable");
      setMessage(failure instanceof Error && failure.message === "AUTH"
        ? "Your session or library.digital-resource.access permission is missing."
        : "Available digital resources could not be validated. No sample resources are displayed.");
    }
    if (catalogResult.status === "fulfilled" && isCatalogList(catalogResult.value)) {
      setCatalog(catalogResult.value.items);
    } else {
      setCatalog([]);
      if (availableResult.status === "fulfilled" && isResourceList(availableResult.value)) {
        setMessage("Digital resources are available, but the catalog list needed to register new resources could not be loaded.");
      }
    }
  }, [request]);

  useEffect(() => {
    void load();
    return () => { sequence.current += 1; mutation.current += 1; };
  }, [load]);

  function resetForm() {
    setCatalogRecordId(""); setTitle(""); setDescription(""); setResourceUrl("");
    setAccessLevel("institutional"); setAllowedRoles(""); setLicenceName(""); setLicenceExpiresAt("");
  }

  async function create(event: FormEvent) {
    event.preventDefault();
    const roles = splitRoles(allowedRoles);
    if (!catalogRecordId || title.trim().length < 2 || !/^https:\/\//i.test(resourceUrl.trim()) ||
        licenceName.trim().length < 2 || (accessLevel === "roles" && roles.length === 0)) {
      setMessage("Choose a digital catalog record and provide a title, HTTPS URL, licence and any required roles.");
      return;
    }
    const expiry = licenceExpiresAt ? new Date(licenceExpiresAt) : undefined;
    if (expiry && (!Number.isFinite(expiry.getTime()) || expiry.getTime() <= Date.now())) {
      setMessage("Licence expiry must be a future date and time.");
      return;
    }
    const current = ++mutation.current;
    setSaving(true); setMessage("");
    try {
      const payload = {
        catalogRecordId, title: title.trim(), description: description.trim(), resourceUrl: resourceUrl.trim(),
        accessLevel, ...(accessLevel === "roles" ? { allowedRoles: roles } : {}),
        licenceName: licenceName.trim(), ...(expiry ? { licenceExpiresAt: expiry.toISOString() } : {})
      };
      const result: unknown = await request<unknown>("/library/digital-resources", {
        method: "POST", body: JSON.stringify(payload)
      });
      if (!isResource(result)) throw new Error("INVALID_RESPONSE");
      if (current !== mutation.current) return;
      setFormOpen(false); resetForm();
      await load();
      if (current === mutation.current) setMessage("Digital library resource registered.");
    } catch (error) {
      if (current !== mutation.current) return;
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "You are not authorized to register digital library resources."
        : "The digital resource could not be registered. Check the catalog record, HTTPS URL, licence and unique resource URL.");
    } finally {
      if (current === mutation.current) setSaving(false);
    }
  }

  return <section className="panel">
    <div className="panel-head">
      <div><p className="eyebrow">LIBRARY SERVICES · DIGITAL COLLECTIONS</p><h2>Digital library resources</h2>
        <p>Discover licensed digital materials available to your authenticated institutional role.</p></div>
      <div className="workspace-actions">
        <button type="button" className="btn secondary" onClick={() => void load()} disabled={saving}>↻ Refresh</button>
        <button type="button" className="btn primary" onClick={() => { resetForm(); setFormOpen(true); }} disabled={saving || catalog.length === 0}>＋ Register resource</button>
      </div>
    </div>
    {message && <p className="alert" role="status">{message}</p>}
    {formOpen && <form className="form-panel" onSubmit={create}>
      <div className="panel-head"><div><h3>Register a licensed resource</h3><p>Only active digital catalog records in this tenant can be linked.</p></div>
        <button type="button" className="btn secondary" onClick={() => setFormOpen(false)} disabled={saving}>Cancel</button></div>
      <label>Digital catalog record<select required value={catalogRecordId} onChange={event => setCatalogRecordId(event.target.value)}>
        <option value="">Select a digital catalog record</option>{catalog.map(item => <option key={item._id} value={item._id}>{item.accessionNumber} · {item.title}</option>)}
      </select></label>
      <label>Resource title<input required minLength={2} maxLength={200} value={title} onChange={event => setTitle(event.target.value)} /></label>
      <label>Description<textarea rows={3} maxLength={3000} value={description} onChange={event => setDescription(event.target.value)} /></label>
      <label>HTTPS resource URL<input required type="url" pattern="https://.*" value={resourceUrl} onChange={event => setResourceUrl(event.target.value)} placeholder="https://provider.example/resource" /></label>
      <label>Access level<select value={accessLevel} onChange={event => setAccessLevel(event.target.value as AccessLevel)}>
        <option value="open">Open to authenticated tenant users</option><option value="institutional">Institutional</option><option value="roles">Specific roles</option>
      </select></label>
      {accessLevel === "roles" && <label>Allowed role codes, comma separated<input required value={allowedRoles} onChange={event => setAllowedRoles(event.target.value)} placeholder="student, lecturer, librarian" /></label>}
      <label>Licence name<input required minLength={2} maxLength={160} value={licenceName} onChange={event => setLicenceName(event.target.value)} placeholder="Institutional library licence" /></label>
      <label>Licence expiry (optional)<input type="datetime-local" value={licenceExpiresAt} onChange={event => setLicenceExpiresAt(event.target.value)} /></label>
      <button type="submit" className="btn primary" disabled={saving || catalog.length === 0}>{saving ? "Saving…" : "Register resource"}</button>
    </form>}
    {state === "loading" ? <p role="status">Loading tenant digital resources…</p> :
      state !== "ready" ? <div className="empty"><p>{state === "unauthorized" ? "Digital library access required." : "Digital resources are unavailable."}</p></div> :
      <div className="table-scroll"><table><thead><tr><th>Resource</th><th>Licence</th><th>Expiry</th><th>Access</th></tr></thead><tbody>
        {resources.map(item => <tr key={item._id}><td><strong>{item.title}</strong><p>{item.description}</p><a href={item.resourceUrl} target="_blank" rel="noopener noreferrer">Open resource ↗</a></td>
          <td>{item.licenceName}</td><td>{item.licenceExpiresAt ? new Date(item.licenceExpiresAt).toLocaleDateString() : "No expiry recorded"}</td><td>{item.status}</td></tr>)}
        {resources.length === 0 && <tr><td colSpan={4}>No licensed resources are currently available to this role.</td></tr>}
      </tbody></table></div>}
  </section>;
}
