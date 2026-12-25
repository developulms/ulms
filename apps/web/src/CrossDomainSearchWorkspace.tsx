import { useEffect, useRef, useState, type FormEvent } from "react";

type ApiRequest = <T>(path: string, init?: RequestInit) => Promise<T>;
export type SearchWorkspaceView = "courses" | "library" | "communications" | "learningContent";
type SearchResult = {
  id: string; domain: string; title: string; subtitle: string;
  workspace: SearchWorkspaceView; updatedAt: string;
};
type SearchResponse = {
  query: string; generatedAt: string; sourcesSearched: string[];
  results: SearchResult[]; limit: number;
};
type State = "idle" | "loading" | "ready" | "unauthorized" | "unavailable";

function isSearchResponse(value: unknown): value is SearchResponse {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  if (typeof row.query !== "string" || typeof row.generatedAt !== "string" ||
      !Number.isFinite(Date.parse(row.generatedAt)) ||
      !Number.isInteger(row.limit) || Number(row.limit) < 1 || Number(row.limit) > 50 ||
      !Array.isArray(row.sourcesSearched) || row.sourcesSearched.length > 10 ||
      !row.sourcesSearched.every(item => typeof item === "string") ||
      !Array.isArray(row.results) || row.results.length > Number(row.limit)) return false;
  return row.results.every(item => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return false;
    const result = item as Record<string, unknown>;
    return typeof result.id === "string" && result.id.length > 0 &&
      typeof result.domain === "string" && typeof result.title === "string" &&
      typeof result.subtitle === "string" && typeof result.updatedAt === "string" &&
      Number.isFinite(Date.parse(result.updatedAt)) &&
      ["courses", "library", "communications", "learningContent"].includes(String(result.workspace));
  });
}

export default function CrossDomainSearchWorkspace({
  request, onNavigate
}: {
  request: ApiRequest;
  onNavigate: (view: SearchWorkspaceView) => void;
}) {
  const sequence = useRef(0);
  const [query, setQuery] = useState("");
  const [state, setState] = useState<State>("idle");
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => () => { sequence.current += 1; }, []);

  async function search(event: FormEvent) {
    event.preventDefault();
    const value = query.trim();
    if (value.length < 2 || value.length > 120 || /[\u0000-\u001f\u007f]/.test(value)) {
      setMessage("Enter 2–120 printable characters to search.");
      setState("idle");
      setResponse(null);
      return;
    }
    const current = ++sequence.current;
    setState("loading");
    setMessage("");
    setResponse(null);
    try {
      const result: unknown = await request<unknown>("/search?query=" + encodeURIComponent(value) + "&limit=25");
      if (current !== sequence.current) return;
      if (!isSearchResponse(result)) throw new Error("INVALID_RESPONSE");
      setResponse(result);
      setState("ready");
    } catch (error) {
      if (current !== sequence.current) return;
      setResponse(null);
      setState(error instanceof Error && error.message === "AUTH" ? "unauthorized" : "unavailable");
      setMessage(error instanceof Error && error.message === "AUTH"
        ? "Your session or tenant search permissions are missing."
        : "Search is unavailable. No sample or cached results are shown.");
    }
  }

  return <section className="panel">
    <div className="panel-head">
      <div><p className="eyebrow">INSTITUTIONAL OPERATIONS · DISCOVERY</p><h2>Search & discovery</h2>
        <p>Find academic courses, course offerings, library items, published notices and published learning content that your current tenant permissions allow you to read.</p></div>
    </div>
    <form className="search-form" onSubmit={search}>
      <label htmlFor="ulms-cross-domain-query">Search all permitted domains</label>
      <div className="workspace-actions">
        <input id="ulms-cross-domain-query" type="search" minLength={2} maxLength={120}
          value={query} onChange={event => setQuery(event.target.value)}
          placeholder="Search course codes, titles, library items or notices" />
        <button type="submit" className="btn primary" disabled={state === "loading" || query.trim().length < 2}>
          {state === "loading" ? "Searching…" : "Search"}
        </button>
      </div>
    </form>
    {message && <p className="alert" role="status">{message}</p>}
    {state === "loading" && <p role="status">Searching authorized tenant records…</p>}
    {state === "unauthorized" && <div className="empty"><p>Sign-in and tenant read permissions are required.</p></div>}
    {state === "unavailable" && <div className="empty"><p>Search results could not be verified.</p></div>}
    {state === "ready" && response && <>
      <div className="panel-head"><div><h3>Results for “{response.query}”</h3>
        <p>{response.results.length} result(s) across {response.sourcesSearched.length} permitted source(s).</p></div></div>
      {response.results.length === 0 ? <div className="empty"><p>No matching records were found in the domains you can access.</p></div> :
        <div className="table-scroll"><table><thead><tr><th>Record</th><th>Domain</th><th>Updated</th><th>Action</th></tr></thead><tbody>
          {response.results.map(item => <tr key={item.workspace + ":" + item.id}>
            <td><strong>{item.title}</strong><p>{item.subtitle}</p></td>
            <td>{item.domain}</td><td>{new Date(item.updatedAt).toLocaleDateString()}</td>
            <td><button type="button" className="btn secondary" onClick={() => onNavigate(item.workspace)}>Open workspace</button></td>
          </tr>)}
        </tbody></table></div>}
    </>}
    {state === "idle" && <div className="empty"><p>Search results are retrieved live from authorized tenant collections. Draft notices and unpublished learning content are excluded.</p></div>}
  </section>;
}
