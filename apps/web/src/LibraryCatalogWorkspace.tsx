import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;
type MaterialType = "book" | "journal" | "thesis" | "media" | "digital";
type CatalogRecord = {
  _id: string; tenantId: string; accessionNumber: string; title: string; creators: string[];
  materialType: MaterialType; isbn?: string; subjects: string[]; publicationYear?: number;
  status: "active" | "withdrawn"; createdAt: string; updatedAt: string;
};
type LoadState = "idle" | "loading" | "ready" | "unauthorized" | "unavailable";
const materialTypes: MaterialType[] = ["book", "journal", "thesis", "media", "digital"];

function isCatalogRecord(value: unknown): value is CatalogRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return typeof item._id === "string" && typeof item.tenantId === "string" &&
    typeof item.accessionNumber === "string" && typeof item.title === "string" &&
    Array.isArray(item.creators) && item.creators.every(entry => typeof entry === "string") &&
    materialTypes.includes(item.materialType as MaterialType) &&
    Array.isArray(item.subjects) && item.subjects.every(entry => typeof entry === "string") &&
    (item.isbn === undefined || typeof item.isbn === "string") &&
    (item.publicationYear === undefined || Number.isInteger(item.publicationYear)) &&
    (item.status === "active" || item.status === "withdrawn") &&
    typeof item.createdAt === "string" && Number.isFinite(Date.parse(item.createdAt)) &&
    typeof item.updatedAt === "string" && Number.isFinite(Date.parse(item.updatedAt));
}

function isCatalogResponse(value: unknown): value is { items: CatalogRecord[]; limit: number } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const result = value as Record<string, unknown>;
  return Number.isInteger(result.limit) && (result.limit as number) >= 1 && (result.limit as number) <= 100 &&
    Array.isArray(result.items) && result.items.length <= (result.limit as number) && result.items.every(isCatalogRecord);
}

function splitList(value: string): string[] {
  return [...new Set(value.split(",").map(entry => entry.trim()).filter(Boolean))];
}

export default function LibraryCatalogWorkspace({ request }: { request: ApiRequest }) {
  const sequence = useRef(0);
  const mutation = useRef(0);
  const [rows, setRows] = useState<CatalogRecord[]>([]);
  const [query, setQuery] = useState("");
  const [materialType, setMaterialType] = useState<"all" | MaterialType>("all");
  const [state, setState] = useState<LoadState>("idle");
  const [message, setMessage] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [accessionNumber, setAccessionNumber] = useState("");
  const [title, setTitle] = useState("");
  const [creators, setCreators] = useState("");
  const [material, setMaterial] = useState<MaterialType>("book");
  const [isbn, setIsbn] = useState("");
  const [subjects, setSubjects] = useState("");
  const [publicationYear, setPublicationYear] = useState("");

  const load = useCallback(async () => {
    const current = ++sequence.current;
    setState("loading"); setMessage("");
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (query.trim()) params.set("query", query.trim());
      if (materialType !== "all") params.set("materialType", materialType);
      const result: unknown = await request<unknown>("/library/catalog?" + params.toString());
      if (current !== sequence.current) return;
      if (!isCatalogResponse(result)) throw new Error("INVALID_RESPONSE");
      setRows(result.items); setState("ready");
    } catch (error) {
      if (current !== sequence.current) return;
      setRows([]);
      setState(error instanceof Error && error.message === "AUTH" ? "unauthorized" : "unavailable");
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "Your session or library.catalog.read permission is missing."
        : "The tenant library catalog could not be loaded. No sample records are displayed.");
    }
  }, [request, query, materialType]);

  useEffect(() => {
    void load();
    return () => { sequence.current += 1; mutation.current += 1; };
  }, [load]);

  function resetForm() {
    setAccessionNumber(""); setTitle(""); setCreators(""); setMaterial("book");
    setIsbn(""); setSubjects(""); setPublicationYear("");
  }

  async function create(event: FormEvent) {
    event.preventDefault();
    const creatorList = splitList(creators);
    const subjectList = splitList(subjects);
    const year = publicationYear.trim() ? Number(publicationYear) : undefined;
    if (accessionNumber.trim().length < 2 || title.trim().length < 1 || creatorList.length === 0) {
      setMessage("Enter an accession number, title and at least one creator.");
      return;
    }
    if (publicationYear.trim() && (!Number.isInteger(year) || year! < 1400 || year! > new Date().getUTCFullYear() + 1)) {
      setMessage("Enter a valid publication year.");
      return;
    }
    const current = ++mutation.current;
    setSaving(true); setMessage("");
    try {
      const payload = {
        accessionNumber: accessionNumber.trim(), title: title.trim(), creators: creatorList,
        materialType: material, ...(isbn.trim() ? { isbn: isbn.trim() } : {}),
        subjects: subjectList, ...(year === undefined ? {} : { publicationYear: year })
      };
      const result: unknown = await request<unknown>("/library/catalog", {
        method: "POST", body: JSON.stringify(payload)
      });
      if (!isCatalogRecord(result) || result.status !== "active") throw new Error("INVALID_RESPONSE");
      if (current !== mutation.current) return;
      setFormOpen(false); resetForm();
      await load();
      if (current === mutation.current) setMessage("Catalog record created.");
    } catch (error) {
      if (current !== mutation.current) return;
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "You are not authorized to create library catalog records."
        : "Catalog record could not be saved. Check accession uniqueness and the entered values, then retry.");
    } finally { if (current === mutation.current) setSaving(false); }
  }

  if (state === "loading" || state === "idle") return <section className="panel loading">Loading tenant library catalog…</section>;
  if (state !== "ready") return <section className="panel"><div className="empty"><h2>{state === "unauthorized" ? "Library access required" : "Library catalog unavailable"}</h2><p>{message}</p></div><div className="center"><button type="button" className="btn secondary" onClick={() => void load()}>Retry</button></div></section>;

  return <div className="workspace-stack">
    <section className="panel">
      <div className="panel-head"><div><p className="eyebrow">LIBRARY SERVICES · TENANT WORKSPACE</p><h2>Catalog and holdings register</h2><p>Search active books, journals, theses, media and digital resources in the current institution.</p></div><button type="button" className="btn primary" onClick={() => { resetForm(); setFormOpen(true); }} disabled={saving}>＋ Add catalog record</button></div>
      <div className="faculty-discovery-controls">
        <label>Search catalog<input value={query} onChange={event => setQuery(event.target.value)} placeholder="Title, accession, creator or subject" /></label>
        <label>Material type<select value={materialType} onChange={event => setMaterialType(event.target.value as "all" | MaterialType)}><option value="all">All materials</option>{materialTypes.map(value => <option key={value} value={value}>{value[0].toUpperCase()+value.slice(1)}</option>)}</select></label>
        <span className="faculty-result-count" role="status" aria-live="polite">{rows.length} record(s) loaded · maximum 100</span>
        <button type="button" className="btn secondary" onClick={() => void load()} disabled={saving}>↻ Refresh</button>
      </div>
      {message && <p className="alert" role="status">{message}</p>}
    </section>
    {formOpen && <form className="panel form-panel" onSubmit={create}>
      <div className="panel-head"><div><h2>Create catalog record</h2><p>Accession numbers are unique within this institution.</p></div><button type="button" className="btn secondary" onClick={() => setFormOpen(false)} disabled={saving}>Cancel</button></div>
      <label>Accession number<input required minLength={2} maxLength={64} value={accessionNumber} onChange={event => setAccessionNumber(event.target.value)} placeholder="LIB-000123" /></label>
      <label>Title<input required maxLength={240} value={title} onChange={event => setTitle(event.target.value)} /></label>
      <label>Creators, comma separated<input required value={creators} onChange={event => setCreators(event.target.value)} placeholder="Author One, Author Two" /></label>
      <label>Material type<select value={material} onChange={event => setMaterial(event.target.value as MaterialType)}>{materialTypes.map(value => <option key={value} value={value}>{value[0].toUpperCase()+value.slice(1)}</option>)}</select></label>
      <label>ISBN (optional)<input value={isbn} onChange={event => setIsbn(event.target.value)} maxLength={17} /></label>
      <label>Subjects, comma separated<input value={subjects} onChange={event => setSubjects(event.target.value)} placeholder="Computer science, Databases" /></label>
      <label>Publication year (optional)<input type="number" min={1400} max={new Date().getUTCFullYear()+1} value={publicationYear} onChange={event => setPublicationYear(event.target.value)} /></label>
      <button type="submit" className="btn primary" disabled={saving}>{saving ? "Saving…" : "Create record"}</button>
    </form>}
    <section className="panel table-panel">
      <div className="panel-head"><div><h2>Catalog register</h2><p>Only authenticated tenant records are shown. Physical copy circulation and digital licence workflows are separate modules.</p></div></div>
      {rows.length === 0 ? <div className="empty"><h3>No catalog records found</h3><p>Add a catalog record or change the search filters.</p></div> :
        <div className="workspace-shortcut-grid">{rows.map(record => <article className="workspace-shortcut" key={record._id}>
          <div className="panel-head"><strong>{record.title}</strong><span className="pill">{record.materialType}</span></div>
          <p>{record.creators.join(", ")}</p>
          <small>Accession: {record.accessionNumber}</small>
          {record.isbn && <small>ISBN: {record.isbn}</small>}
          {record.publicationYear && <small>Published: {record.publicationYear}</small>}
          {record.subjects.length > 0 && <small>Subjects: {record.subjects.join(", ")}</small>}
        </article>)}</div>}
    </section>
  </div>;
}
