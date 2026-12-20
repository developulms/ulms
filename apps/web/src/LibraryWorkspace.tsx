import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { isLibraryCatalogRecord, parseLibraryCatalogList } from "./library-contract.mjs";

type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;
type MaterialType = "book" | "journal" | "thesis" | "media" | "digital";
type LibraryRecord = {
  _id: string; tenantId: string; accessionNumber: string; title: string; creators: string[];
  materialType: MaterialType; isbn?: string; subjects: string[]; publicationYear?: number;
  status: "active" | "withdrawn"; createdAt: string; updatedAt: string;
};
type LoadState = "loading" | "ready" | "unauthorized" | "unavailable";
const MATERIAL_TYPES: MaterialType[] = ["book", "journal", "thesis", "media", "digital"];

export default function LibraryWorkspace({ request }: { request: ApiRequest }) {
  const loadSequence = useRef(0);
  const mutationSequence = useRef(0);
  const [items, setItems] = useState<LibraryRecord[]>([]);
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [state, setState] = useState<LoadState>("loading");
  const [query, setQuery] = useState("");
  const [materialType, setMaterialType] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [appliedMaterialType, setAppliedMaterialType] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [accessionNumber, setAccessionNumber] = useState("");
  const [title, setTitle] = useState("");
  const [creators, setCreators] = useState("");
  const [recordType, setRecordType] = useState<MaterialType>("book");
  const [isbn, setIsbn] = useState("");
  const [subjects, setSubjects] = useState("");
  const [publicationYear, setPublicationYear] = useState("");

  const load = useCallback(async (nextQuery = "", nextType = "") => {
    const sequence = ++loadSequence.current;
    setState("loading");
    setMessage("");
    const params = new URLSearchParams({ limit: "100" });
    if (nextQuery.trim()) params.set("query", nextQuery.trim());
    if (nextType) params.set("materialType", nextType);
    try {
      const result: unknown = await request("/library/catalog?" + params.toString());
      if (sequence !== loadSequence.current) return;
      const parsed = parseLibraryCatalogList(result);
      if (!parsed.valid) throw new Error("The library catalog response failed tenant-scope validation.");
      setItems(parsed.items as LibraryRecord[]);
      setTenantId(parsed.tenantId);
      setState("ready");
    } catch (error) {
      if (sequence !== loadSequence.current) return;
      setItems([]);
      setTenantId(null);
      setState(error instanceof Error && error.message === "AUTH" ? "unauthorized" : "unavailable");
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "Library catalog access is not granted to this account."
        : "The library catalog could not be verified. No sample records are displayed.");
    }
  }, [request]);

  useEffect(() => {
    const clearTenantState = () => {
      loadSequence.current += 1;
      mutationSequence.current += 1;
      setItems([]);
      setTenantId(null);
      setQuery("");
      setMaterialType("");
      setAppliedQuery("");
      setAppliedMaterialType("");
      setFormOpen(false);
      setAccessionNumber("");
      setTitle("");
      setCreators("");
      setIsbn("");
      setSubjects("");
      setPublicationYear("");
      setSaving(false);
    };
    const handleTenantChange = () => {
      clearTenantState();
      setState("loading");
      setMessage("Institution changed. Reloading the library catalog for the active tenant.");
      void load("", "");
    };
    const handleSessionExpired = () => {
      clearTenantState();
      setState("unauthorized");
      setMessage("Your session has expired. Sign in again to access library records.");
    };
    window.addEventListener("ulms:tenant-context-changed", handleTenantChange);
    window.addEventListener("ulms:session-expired", handleSessionExpired);
    void load();
    return () => {
      loadSequence.current += 1;
      mutationSequence.current += 1;
      window.removeEventListener("ulms:tenant-context-changed", handleTenantChange);
      window.removeEventListener("ulms:session-expired", handleSessionExpired);
    };
  }, [load]);

  function applyFilters(event: FormEvent) {
    event.preventDefault();
    setAppliedQuery(query.trim());
    setAppliedMaterialType(materialType);
    void load(query.trim(), materialType);
  }

  function resetForm() {
    setAccessionNumber("");
    setTitle("");
    setCreators("");
    setRecordType("book");
    setIsbn("");
    setSubjects("");
    setPublicationYear("");
    setFormOpen(false);
  }

  async function createRecord(event: FormEvent) {
    event.preventDefault();
    const creatorList = creators.split(",").map(value => value.trim()).filter(Boolean);
    const subjectList = subjects.split(",").map(value => value.trim()).filter(Boolean);
    const year = publicationYear.trim() ? Number(publicationYear) : undefined;
    if (!accessionNumber.trim() || !title.trim() || !creatorList.length ||
        (publicationYear.trim() && (!Number.isInteger(year) || year! < 1400 || year! > new Date().getUTCFullYear() + 1))) {
      setMessage("Provide an accession number, title, at least one creator and a valid publication year.");
      return;
    }
    const sequence = ++mutationSequence.current;
    setSaving(true);
    setMessage("");
    try {
      const created: unknown = await request("/library/catalog", {
        method: "POST",
        body: JSON.stringify({
          accessionNumber: accessionNumber.trim(),
          title: title.trim(),
          creators: creatorList,
          materialType: recordType,
          ...(isbn.trim() ? { isbn: isbn.trim() } : {}),
          subjects: subjectList,
          ...(year !== undefined ? { publicationYear: year } : {})
        })
      });
      if (sequence !== mutationSequence.current) return;
      if (!isLibraryCatalogRecord(created) || created.status !== "active" ||
          (tenantId !== null && created.tenantId !== tenantId)) {
        throw new Error("The created catalog record failed response or tenant-scope validation.");
      }
      setMessage("Catalog record created and verified.");
      resetForm();
      setAppliedQuery("");
      setAppliedMaterialType("");
      setQuery("");
      setMaterialType("");
      await load("", "");
    } catch (error) {
      if (sequence !== mutationSequence.current) return;
      setMessage(error instanceof Error ? error.message : "The catalog record could not be created. Check your access and retry.");
    } finally {
      if (sequence === mutationSequence.current) setSaving(false);
    }
  }

  const visibleCount = items.length;
  return <section className="workspace-stack">
    <section className="panel">
      <div className="panel-head">
        <div><p className="eyebrow">UNIVERSITY SERVICES</p><h2>Library catalog</h2>
          <p>Search tenant-owned books, journals, theses, media and digital resources.</p>
          {tenantId && <small className="form-hint">Verified active institution: {tenantId}</small>}
        </div>
        <div className="form-actions">
          <button type="button" className="btn secondary" disabled={state === "loading" || saving} onClick={() => void load(appliedQuery, appliedMaterialType)}>Refresh</button>
          <button type="button" className="btn primary" disabled={saving} onClick={() => setFormOpen(open => !open)}>{formOpen ? "Close form" : "＋ Add catalog record"}</button>
        </div>
      </div>
      {message && <div className="alert" role="status" aria-live="polite">{message}</div>}
      {formOpen && <form className="form-panel" onSubmit={createRecord}>
        <div className="panel-head"><div><h3>Add library record</h3><p>Accession numbers are unique within the active institution.</p></div>
          <button type="button" className="close" onClick={resetForm} aria-label="Close catalog record form">×</button></div>
        <div className="form-grid">
          <label>Accession number<input required minLength={2} maxLength={64} value={accessionNumber} onChange={event => setAccessionNumber(event.target.value)} placeholder="LIB-000123"/></label>
          <label>Title<input required minLength={1} maxLength={240} value={title} onChange={event => setTitle(event.target.value)} placeholder="Introduction to Biology"/></label>
          <label>Creators (comma separated)<input required value={creators} onChange={event => setCreators(event.target.value)} placeholder="Author name, editor name"/></label>
          <label>Material type<select value={recordType} onChange={event => setRecordType(event.target.value as MaterialType)}>{MATERIAL_TYPES.map(value => <option key={value} value={value}>{value[0].toUpperCase()+value.slice(1)}</option>)}</select></label>
          <label>ISBN (optional)<input maxLength={17} value={isbn} onChange={event => setIsbn(event.target.value)} placeholder="978-0000000000"/></label>
          <label>Publication year<input type="number" min={1400} max={new Date().getUTCFullYear()+1} value={publicationYear} onChange={event => setPublicationYear(event.target.value)} placeholder="2026"/></label>
        </div>
        <label>Subjects (comma separated)<input value={subjects} onChange={event => setSubjects(event.target.value)} placeholder="biology, science, textbooks"/></label>
        <div className="form-actions"><button type="button" className="btn secondary" disabled={saving} onClick={resetForm}>Cancel</button>
          <button type="submit" className="btn primary" disabled={saving}>{saving ? "Saving…" : "Create catalog record"}</button></div>
      </form>}
      <form className="calendar-register-filters" onSubmit={applyFilters}>
        <label>Search catalog<input type="search" maxLength={120} value={query} onChange={event => setQuery(event.target.value)} placeholder="Title, accession, creator or subject…"/></label>
        <label>Material type<select value={materialType} onChange={event => setMaterialType(event.target.value)}><option value="">All material types</option>{MATERIAL_TYPES.map(value => <option key={value} value={value}>{value[0].toUpperCase()+value.slice(1)}</option>)}</select></label>
        <div className="form-actions"><button type="submit" className="btn secondary" disabled={state === "loading"}>Apply filters</button>
          <button type="button" className="btn secondary" disabled={state === "loading" && !query && !materialType} onClick={() => {setQuery("");setMaterialType("");setAppliedQuery("");setAppliedMaterialType("");void load("","");}}>Clear</button></div>
      </form>
      {state === "loading" ? <p className="loading" role="status" aria-live="polite">Loading library catalog…</p> :
        state === "unauthorized" ? <div className="empty"><h3>Library access required</h3><p>Sign in with an account granted library.catalog.read. Catalog data is never fabricated.</p></div> :
        state === "unavailable" ? <div className="empty"><h3>Catalog unavailable</h3><p>{message || "The tenant-scoped catalog could not be loaded."}</p><button type="button" className="btn secondary" onClick={() => void load()}>Retry</button></div> :
        <><p className="calendar-register-count" role="status" aria-live="polite">Showing {visibleCount} verified catalog record(s) · maximum 100 per request</p>
          {items.length === 0 ? <div className="empty"><h3>No matching catalog records</h3><p>Create the first record or adjust the search and material-type filters.</p></div> :
            <div className="table-scroll"><table className="data-table"><caption className="sr-only">Tenant-scoped library catalog records with accession number, title, creators, material type, publication year and subjects</caption>
              <thead><tr><th scope="col">Accession</th><th scope="col">Title and creators</th><th scope="col">Type</th><th scope="col">Year / ISBN</th><th scope="col">Subjects</th></tr></thead>
              <tbody>{items.map(record => <tr key={record._id}>
                <td><strong>{record.accessionNumber}</strong></td>
                <td><strong>{record.title}</strong><p>{record.creators.join(", ")}</p></td>
                <td>{record.materialType}</td>
                <td>{record.publicationYear ?? "—"}<p>{record.isbn ?? "—"}</p></td>
                <td>{record.subjects.length ? record.subjects.join(", ") : "—"}</td>
              </tr>)}</tbody>
            </table></div>}
        </>}
    </section>
  </section>;
}
