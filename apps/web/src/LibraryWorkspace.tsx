import { useCallback, useEffect, useState, type FormEvent } from "react";

type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;
type MaterialType = "book" | "journal" | "thesis" | "media" | "digital";
type CatalogRecord = {
  _id: string; accessionNumber: string; title: string; creators: string[];
  materialType: MaterialType; isbn?: string; subjects: string[];
  publicationYear?: number; status: "active" | "withdrawn"; updatedAt: string;
};
type CatalogPage = { items: CatalogRecord[]; limit: number };
const MATERIAL_TYPES: MaterialType[] = ["book", "journal", "thesis", "media", "digital"];

function isCatalogRecord(value: unknown): value is CatalogRecord {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return typeof row._id === "string" && row._id.length > 0 &&
    typeof row.accessionNumber === "string" && typeof row.title === "string" &&
    Array.isArray(row.creators) && row.creators.every(item => typeof item === "string") &&
    MATERIAL_TYPES.includes(row.materialType as MaterialType) &&
    Array.isArray(row.subjects) && row.subjects.every(item => typeof item === "string") &&
    (row.isbn === undefined || typeof row.isbn === "string") &&
    (row.publicationYear === undefined || Number.isSafeInteger(row.publicationYear)) &&
    (row.status === "active" || row.status === "withdrawn") &&
    typeof row.updatedAt === "string" && Number.isFinite(Date.parse(row.updatedAt));
}
function isCatalogPage(value: unknown): value is CatalogPage {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return Array.isArray(row.items) && row.items.length <= 100 && row.items.every(isCatalogRecord) &&
    Number.isSafeInteger(row.limit) && Number(row.limit) >= 1 && Number(row.limit) <= 100;
}

export default function LibraryWorkspace({ request }: { request: ApiRequest }) {
  const [items, setItems] = useState<CatalogRecord[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "unavailable">("loading");
  const [query, setQuery] = useState("");
  const [filterType, setFilterType] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [accessionNumber, setAccessionNumber] = useState("");
  const [title, setTitle] = useState("");
  const [creators, setCreators] = useState("");
  const [materialType, setMaterialType] = useState<MaterialType>("book");
  const [isbn, setIsbn] = useState("");
  const [subjects, setSubjects] = useState("");
  const [publicationYear, setPublicationYear] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const refresh = useCallback(async (search = query, type = filterType) => {
    setState("loading"); setMessage("");
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (search.trim()) params.set("query", search.trim());
      if (type) params.set("materialType", type);
      const result: unknown = await request("/library/catalog?" + params.toString());
      if (!isCatalogPage(result)) throw new Error("The library catalog response failed validation.");
      setItems(result.items); setState("ready");
    } catch (error) {
      setItems([]); setState("unavailable");
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "Sign in with library.catalog.read permission to view this tenant's catalog."
        : "The library catalog is unavailable. Check tenant access and API health.");
    }
  }, [request, query, filterType]);

  useEffect(() => { void refresh("", ""); }, [refresh]);

  async function search(event: FormEvent) {
    event.preventDefault();
    await refresh(query, filterType);
  }
  async function createRecord(event: FormEvent) {
    event.preventDefault();
    if (saving || accessionNumber.trim().length < 2 || !title.trim() || !creators.trim()) return;
    const creatorList = creators.split(",").map(value => value.trim()).filter(Boolean);
    const subjectList = subjects.split(",").map(value => value.trim()).filter(Boolean);
    const year = publicationYear.trim() ? Number(publicationYear) : undefined;
    if (creatorList.length > 20 || subjectList.length > 30 ||
        (year !== undefined && (!Number.isInteger(year) || year < 1400 || year > new Date().getUTCFullYear() + 1))) {
      setMessage("Check the creator, subject and publication-year limits before saving.");
      return;
    }
    setSaving(true); setMessage("");
    try {
      const result: unknown = await request("/library/catalog", {
        method: "POST", body: JSON.stringify({
          accessionNumber: accessionNumber.trim(), title: title.trim(), creators: creatorList,
          materialType, ...(isbn.trim() ? { isbn: isbn.trim() } : {}),
          ...(subjectList.length ? { subjects: subjectList } : {}),
          ...(year !== undefined ? { publicationYear: year } : {})
        })
      });
      if (!isCatalogRecord(result)) throw new Error("The created catalog record failed response validation.");
      setItems(current => [result, ...current.filter(item => item._id !== result._id)]);
      setAccessionNumber(""); setTitle(""); setCreators(""); setIsbn(""); setSubjects(""); setPublicationYear("");
      setShowCreate(false); setMessage("Catalog record created.");
    } catch (error) {
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "You need library.catalog.create permission to add a catalog record."
        : error instanceof Error && error.message === "API"
          ? "The accession number may already exist in this tenant, or the submitted record was rejected."
          : "The catalog record could not be saved. Review the fields and retry.");
    } finally { setSaving(false); }
  }

  return <section className="workspace-grid" aria-label="Library catalog workspace">
    <section className="panel" aria-labelledby="library-catalog-heading">
      <div className="panel-head"><div><p className="eyebrow">LIBRARY SERVICES · LIB-001</p><h2 id="library-catalog-heading">Library catalog</h2><p>Search tenant-owned catalog records. Physical holdings, licensed access and circulation are separate delivery increments.</p></div><button className="btn primary" type="button" onClick={() => setShowCreate(value => !value)}>{showCreate ? "Close form" : "Add record"}</button></div>
      {message && <p className="alert" role="status">{message}</p>}
      <form className="toolbar" onSubmit={search}>
        <label>Search catalog<input value={query} onChange={event => setQuery(event.target.value)} maxLength={120} placeholder="Title, accession, creator or subject"/></label>
        <label>Material type<select value={filterType} onChange={event => setFilterType(event.target.value)}><option value="">All types</option>{MATERIAL_TYPES.map(type => <option key={type} value={type}>{type}</option>)}</select></label>
        <button className="btn secondary" type="submit">Search</button>
      </form>
      {showCreate && <form className="form-panel" onSubmit={createRecord}>
        <div className="panel-head"><div><h3>Add catalog record</h3><p>Fields are validated again by the API and MongoDB schema.</p></div></div>
        <div className="form-grid">
          <label>Accession number<input required minLength={2} maxLength={64} value={accessionNumber} onChange={event => setAccessionNumber(event.target.value)}/></label>
          <label>Title<input required maxLength={240} value={title} onChange={event => setTitle(event.target.value)}/></label>
          <label>Creators (comma separated)<input required value={creators} onChange={event => setCreators(event.target.value)} placeholder="Author One, Author Two"/></label>
          <label>Material type<select value={materialType} onChange={event => setMaterialType(event.target.value as MaterialType)}>{MATERIAL_TYPES.map(type => <option key={type} value={type}>{type}</option>)}</select></label>
          <label>ISBN (optional)<input value={isbn} onChange={event => setIsbn(event.target.value)} maxLength={17}/></label>
          <label>Publication year<input type="number" min={1400} max={new Date().getUTCFullYear()+1} value={publicationYear} onChange={event => setPublicationYear(event.target.value)}/></label>
          <label className="full">Subjects (comma separated)<input value={subjects} onChange={event => setSubjects(event.target.value)} placeholder="Computer science, Engineering"/></label>
        </div>
        <div className="form-actions"><button className="btn primary" type="submit" disabled={saving}>{saving ? "Saving…" : "Save catalog record"}</button></div>
      </form>}
      {state === "loading" && <p role="status">Loading catalog…</p>}
      {state === "unavailable" && <p role="alert">Catalog records could not be loaded.</p>}
      {state === "ready" && <div className="table-scroll"><table><thead><tr><th>Accession</th><th>Title</th><th>Creators</th><th>Type</th><th>Year</th><th>Status</th></tr></thead><tbody>
        {items.map(item => <tr key={item._id}><td>{item.accessionNumber}</td><td>{item.title}</td><td>{item.creators.join(", ")}</td><td>{item.materialType}</td><td>{item.publicationYear ?? "—"}</td><td>{item.status}</td></tr>)}
        {!items.length && <tr><td colSpan={6}>No catalog records match this search.</td></tr>}
      </tbody></table></div>}
    </section>
  </section>;
}
