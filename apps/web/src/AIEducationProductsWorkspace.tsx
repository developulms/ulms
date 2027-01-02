import { useEffect, useState } from "react";
import ChatAgentWorkspace from "./ChatAgentWorkspace";
import "./AIEducationProductsWorkspace.css";

type Request = <T>(path: string, init?: RequestInit) => Promise<T>;
type AgentProductId = "lecturer" | "curriculum" | "assessment" | "admissions" | "matching" | "essay" | "career" | "support" | "research" | "institutional";
type Stream = (path: string, signal: AbortSignal, onEvent: (id: string, data: unknown) => void) => Promise<void>;
type ProviderStatus = { configured: boolean; configurationState: "configured" | "unconfigured" | "invalid"; circuit: { state: "closed" | "open" | "half-open"; consecutiveFailures: number; retryAfterMs: number } };
function isProviderStatus(value: unknown): value is ProviderStatus {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  const circuit = item.circuit;
  if (!circuit || typeof circuit !== "object") return false;
  const state = circuit as Record<string, unknown>;
  return typeof item.configured === "boolean" &&
    ["configured", "unconfigured", "invalid"].includes(String(item.configurationState)) &&
    (item.configurationState === "configured" ? item.configured === true : item.configured === false) &&
    ["closed", "open", "half-open"].includes(String(state.state)) &&
    Number.isSafeInteger(state.consecutiveFailures) && Number(state.consecutiveFailures) >= 0 &&
    Number.isSafeInteger(state.retryAfterMs) && Number(state.retryAfterMs) >= 0;
}
type Product = {
  id: AgentProductId;
  name: string;
  category: string;
  summary: string;
  outcomes: string[];
  prompt: string;
  toolIds: readonly string[];
};
const products: Product[] = [
  {
    id: "lecturer", name: "Autonomous ULMS Lecturer", category: "Teaching & learning",
    summary: "Plan teaching, explain concepts and prepare course-aligned learning experiences.",
    toolIds: ["academic.courses.list","academic.calendars.list","academic.curricula.list","academic.course-offerings.list","academic.organizations.list","academic.programmes.list","academic.gradebook.assessments.list","learning.assignments.list","learning.submissions.list"],
    outcomes: ["Lesson and lecture plans", "Learning objectives and activities", "Accessible explanations and study guides"],
    prompt: "Act as the Autonomous ULMS Lecturer. First use the available authenticated, tenant-scoped read-only ULMS tools to discover relevant courses, curricula, offerings, calendars and teaching context. Then ask only for missing course level, topic, learning outcomes, duration, learner context and institutional constraints. Produce a structured lesson plan, teaching sequence, formative checks, accessible learning resources and differentiation suggestions. Cite retrieved institutional records, distinguish them from user-provided evidence and general suggestions, and state clearly when a relevant tool or record is unavailable. Do not invent institutional policy or claim to publish content."
  },
  {
    id: "curriculum", name: "AI Curriculum & Discovery", category: "Academic design",
    summary: "Explore programmes, map curriculum outcomes and inspect prerequisite relationships.",
    toolIds: ["academic.courses.list","academic.calendars.list","academic.curricula.list","academic.course-offerings.list","academic.organizations.list","academic.programmes.list"],
    outcomes: ["Outcome-to-course mapping", "Curriculum gap analysis", "Prerequisite and progression explanations"],
    prompt: "Act as ULMS AI Curriculum & Discovery. First use the available authenticated, tenant-scoped read-only ULMS tools to retrieve programme curricula, course catalogue, academic organization and offering context. Ask for the programme or award level and intended outcomes only when they are not available in those records. Produce a traceable outcome-to-course map, identify gaps and duplication, and explain prerequisite dependencies. Cite retrieved records, distinguish them from user-provided evidence and flag missing sources. Leave approval and curriculum publication to authorized academic reviewers."
  },
  {
    id: "assessment", name: "AI Exams & Assessment", category: "Assessment",
    summary: "Support assessment blueprinting, rubric design and quality review.",
    toolIds: ["academic.courses.list","academic.course-offerings.list","academic.gradebook.assessments.list"],
    outcomes: ["Assessment blueprints", "Rubrics and marking criteria", "Coverage and moderation checks"],
    prompt: "Act as ULMS AI Exams & Assessment. First use the available authenticated, tenant-scoped read-only ULMS tools to retrieve relevant course, course-offering and assessment-definition records. Ask for assessment type, syllabus, outcomes, weighting, accommodations and examination rules only when they are not present in the retrieved records. Prepare an assessment blueprint and transparent rubric aligned to verified learning outcomes. Cite retrieved records, flag missing evidence, and check coverage, cognitive demand, clarity, accessibility and ambiguity. Do not generate confidential live examination content, assign official grades or bypass moderation and academic integrity controls."
  },
  {
    id: "admissions", name: "AI Admissions", category: "Admissions",
    summary: "Organize applicant information and support consistent, explainable review.",
    toolIds: ["academic.courses.list","academic.calendars.list","academic.curricula.list","academic.course-offerings.list","academic.organizations.list","academic.programmes.list","admissions.intakes.list"],
    outcomes: ["Application completeness checks", "Evidence summaries", "Human-review checklists"],
    prompt: "Act as ULMS AI Admissions support. First use the available authenticated, tenant-scoped read-only ULMS tools to retrieve published admissions intake windows and programme context. Ask for applicant-specific documents and any criteria not present in the official records; do not assume access to private application files unless an authorized tool actually returns them. Produce a criterion-by-criterion evidence checklist, identify missing documents and explain uncertainty. Cite verified institutional records and clearly label applicant-supplied evidence. Do not infer protected characteristics, make an admission decision, rank applicants automatically or treat unsupported claims as verified."
  },
  {
    id: "matching", name: "AI Programme Matching", category: "Student pathways",
    summary: "Compare learner interests and preparation with programme requirements.",
    toolIds: ["academic.courses.list","academic.calendars.list","academic.curricula.list","academic.course-offerings.list","academic.organizations.list","academic.programmes.list","academic.enrollments.mine.list","learning.assignments.mine.list"],
    outcomes: ["Explainable programme comparisons", "Prerequisite gap summaries", "Pathway and preparation suggestions"],
    prompt: "Act as ULMS AI Programme Matching. First use the available authenticated, tenant-scoped read-only ULMS tools to retrieve published programme curricula, course offerings and the current learner's own enrolment context where authorized. Ask the learner for goals, interests and preferences rather than inferring them. Compare those preferences with verified programme evidence; explain matches, trade-offs, prerequisites and preparation gaps, citing retrieved records and identifying missing data. Do not make admission, scholarship or progression decisions and do not infer sensitive traits."
  },
  {
    id: "essay", name: "AI Essay Coach", category: "Academic skills",
    summary: "Coach planning, argument structure, revision and source evaluation.",
    toolIds: ["academic.courses.list","academic.curricula.list","learning.assignments.mine.list","library.catalog.search"],
    outcomes: ["Essay plans and argument maps", "Formative feedback", "Institutional library catalogue discovery", "Citation and clarity checks"],
    prompt: "Act as ULMS AI Essay Coach. Coach my writing rather than writing an assessed submission for me. First use the available authenticated, tenant-scoped read-only ULMS tools to retrieve relevant course context, my own assignment details where authorized, and institutional library catalogue matches. Ask for any missing assignment brief, rubric, draft and citation style. Make clear that catalogue presence is not independent verification of a source. Give specific formative feedback on thesis, structure, evidence, reasoning, clarity and referencing. Explain revision choices and preserve my authorship. Cite retrieved records accurately; never fabricate sources or citations."
  },
  {
    id: "career", name: "AI Career Intelligence", category: "Employability",
    summary: "Translate skills and study experience into career exploration and development plans.",
    toolIds: ["academic.courses.list","academic.calendars.list","academic.curricula.list","academic.course-offerings.list","academic.organizations.list","academic.programmes.list","academic.enrollments.mine.list","learning.assignments.mine.list"],
    outcomes: ["Skills inventories", "Role and competency comparisons", "Actionable development plans"],
    prompt: "Act as ULMS AI Career Intelligence. First use available authenticated, tenant-scoped read-only ULMS tools to retrieve relevant programme, curriculum and the current learner's own enrolment context where authorized. Ask me to choose career interests, goals, skills and constraints; never infer these from protected traits. Map transferable skills, compare role requirements using only available evidence, identify development opportunities and propose a realistic action plan. Clearly label any general labour-market assumptions, state when no verified labour-market connector is available, and do not promise employment outcomes."
  },
  {
    id: "support", name: "AI Student Support", category: "Student experience",
    summary: "Help students navigate services, study challenges and appropriate referrals.",
    toolIds: ["academic.courses.list","academic.calendars.list","academic.enrollments.mine.list","learning.assignments.mine.list"],
    outcomes: ["Service navigation", "Study and wellbeing signposting", "Support request preparation"],
    prompt: "Act as ULMS AI Student Support. First use available authenticated, tenant-scoped read-only ULMS tools to retrieve relevant published course, calendar and the current learner's own enrolment or assignment context where authorized. Ask what I need help with and what personal context I choose to share. If institutional service-directory records are not available through an approved tool, say so and ask for the relevant contact information rather than inventing services. Be supportive, respectful and privacy-conscious. Do not diagnose, make disciplinary or funding decisions, or promise a service outcome; identify urgent safety concerns and direct the person to appropriate local emergency or professional support."
  },
  {
    id: "research", name: "AI Research Intelligence", category: "Research",
    summary: "Support research framing, literature synthesis and methodological planning.",
    toolIds: ["academic.courses.list","academic.curricula.list","academic.calendars.list","academic.organizations.list","academic.programmes.list","library.catalog.search"],
    outcomes: ["Research question refinement", "Institutional library catalogue discovery", "Literature synthesis matrices", "Methodology and ethics checklists"],
    prompt: "Act as ULMS AI Research Intelligence. First use available authenticated, tenant-scoped read-only ULMS tools to retrieve relevant academic organization, curriculum, calendar and institutional library catalogue context. Ask for the discipline, research question, source corpus, method, population and ethics requirements that are not available in those records. Use catalogue results only as discovery leads, not proof of external publication or source validity. Distinguish retrieved institutional records, user-supplied sources and hypotheses; identify conflicting evidence and limitations, and produce a reproducible synthesis or methodology checklist. Never invent papers, DOIs, results or ethics approvals."
  },
  {
    id: "institutional", name: "AI Institutional Intelligence", category: "Institutional planning",
    summary: "Interpret approved institutional evidence and support planning and quality review.",
    toolIds: ["academic.courses.list","academic.calendars.list","academic.curricula.list","academic.course-offerings.list","academic.organizations.list","academic.programmes.list","admissions.intakes.list"],
    outcomes: ["Evidence-based performance summaries", "Trend and risk interpretation", "Planning and quality-review briefs"],
    prompt: "Act as ULMS AI Institutional Intelligence. First use the available authenticated, tenant-scoped read-only ULMS tools to retrieve relevant academic structures, curricula, calendars, offerings and published admissions intake records within the caller's permissions. Ask for reporting period, metric definitions, intended audience and approved data scope when they are not present in source records. Produce a traceable analysis that cites retrieved evidence and separates facts, assumptions, limitations and hypotheses. Do not fabricate metrics, expose personal records, infer causation from correlation or make binding institutional decisions."
  }
];
const TOOL_LABELS: Readonly<Record<string, string>> = {
  "academic.courses.list": "Academic course catalogue",
  "academic.calendars.list": "Published academic calendars and terms",
  "academic.curricula.list": "Versioned programme curricula",
  "academic.course-offerings.list": "Course offerings and term assignments",
  "academic.organizations.list": "Campus, faculty, school and department structure",
  "academic.programmes.list": "Active academic programme catalogue",
  "academic.gradebook.assessments.list": "Assessment definitions and publication status",
  "admissions.intakes.list": "Published admissions intake windows and criteria",
  "academic.enrollments.mine.list": "The authenticated learner's own enrolments",
  "learning.assignments.list": "Assignments for authorized course offerings",
  "learning.assignments.mine.list": "The authenticated learner's own assignments",
  "learning.submissions.list": "Submissions for assignments owned by the instructor",
  "library.catalog.search": "Tenant-scoped institutional library catalogue"
};


function isProductCapabilities(value: unknown): value is Array<{ id: AgentProductId; title: string; allowedToolIds: string[] }> {
  if (!Array.isArray(value) || value.length !== products.length) return false;
  const seen = new Set<string>();
  return value.every(entry => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return false;
    const item = entry as Record<string, unknown>;
    const product = products.find(candidate => candidate.id === item.id);
    if (!product || seen.has(product.id) || item.title !== product.name || !Array.isArray(item.allowedToolIds)) return false;
    if (!item.allowedToolIds.every(toolId => typeof toolId === "string" && Object.prototype.hasOwnProperty.call(TOOL_LABELS, toolId))) return false;
    if (new Set(item.allowedToolIds).size !== item.allowedToolIds.length) return false;
    seen.add(product.id);
    return true;
  }) && seen.size === products.length;
}
export default function AIEducationProductsWorkspace({ request, stream }: { request: Request; stream?: Stream }) {
  const [selected, setSelected] = useState<Product | null>(null);
  const [providerStatus, setProviderStatus] = useState<ProviderStatus | null>(null);
  const [providerStatusError, setProviderStatusError] = useState("");
  const [providerStatusLoading, setProviderStatusLoading] = useState(true);
  const [serverCapabilities, setServerCapabilities] = useState<Record<string, string[]> | null>(null);
  const [capabilitiesError, setCapabilitiesError] = useState("");
  const [capabilitiesLoading, setCapabilitiesLoading] = useState(true);
  const [capabilitiesRevision, setCapabilitiesRevision] = useState(0);
  const [query, setQuery] = useState("");
  useEffect(() => {
    let current = true;
    let latestRequest = 0;
    const refresh = () => {
      const requestId = ++latestRequest;
      void request<unknown>("/agent/status").then(result => {
        if (!current || requestId !== latestRequest) return;
        if (!isProviderStatus(result)) throw new Error("The AI provider status response failed integrity validation.");
        setProviderStatus(result);
        setProviderStatusError("");
      }).catch(reason => {
        if (current && requestId === latestRequest) {
          // Never keep a previous successful poll visible as the current provider state.
          setProviderStatus(null);
          setProviderStatusError(reason instanceof Error ? reason.message : "AI provider status is unavailable.");
        }
      }).finally(() => {
        if (current && requestId === latestRequest) setProviderStatusLoading(false);
      });
    };
    refresh();
    const timer = window.setInterval(refresh, 15000);
    return () => { current = false; window.clearInterval(timer); };
  }, [request]);

  useEffect(() => {
    let current = true;
    let latestRequest = 0;
    const refresh = () => {
      const requestId = ++latestRequest;
      setCapabilitiesLoading(true);
      // Do not display stale grants as current while a new authorization snapshot is loading.
      setServerCapabilities(null);
      void request<unknown>("/agent/products").then(result => {
        if (!current || requestId !== latestRequest) return;
        if (!isProductCapabilities(result)) throw new Error("The server product-capability response failed integrity validation.");
        setServerCapabilities(Object.fromEntries(result.map(item => [item.id, item.allowedToolIds])));
        setCapabilitiesError("");
      }).catch(reason => {
        if (!current || requestId !== latestRequest) return;
        setServerCapabilities(null);
        setCapabilitiesError(reason instanceof Error ? reason.message : "Server product capabilities are unavailable.");
      }).finally(() => {
        if (current && requestId === latestRequest) setCapabilitiesLoading(false);
      });
    };
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    refresh();
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      current = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [request, capabilitiesRevision]);
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const visibleProducts = normalizedQuery
    ? products.filter(product => [product.name, product.category, product.summary, ...product.outcomes]
      .some(value => value.toLocaleLowerCase().includes(normalizedQuery)))
    : products;
  if (selected) return <section className="ai-products-workspace" aria-label="ULMS AI product workspace">
    <div className="ai-products-selected">
      <button className="btn secondary" type="button" onClick={() => setSelected(null)}>← All AI products</button>
      <div><p className="eyebrow">ULMS AI EDUCATION ECOSYSTEM · {selected.category}</p>
        <h2>{selected.name}</h2><p>{selected.summary}</p></div>
      <ul className="ai-outcomes">{selected.outcomes.map(outcome => <li key={outcome}>{outcome}</li>)}</ul>
      <section className="ai-product-tool-scope" aria-labelledby="ai-product-tool-scope-title">
        <div><h3 id="ai-product-tool-scope-title">Connected ULMS data tools</h3>
          <p>These are the exact read-only tools authorized for this product by the server. Access remains subject to your active tenant, identity and permissions. Tools not listed here are not available to this product.</p></div>
        <div className="ai-product-tool-scope-actions">
          <button className="btn secondary" type="button" onClick={() => setCapabilitiesRevision(value => value + 1)}
            disabled={capabilitiesLoading}>{capabilitiesLoading ? "Refreshing grants…" : "Refresh live grants"}</button>
          <small>Authorization display refreshes every 30 seconds and when this window regains focus. The server still rechecks every tool call.</small>
        </div>
        {capabilitiesLoading ? <p role="status">Verifying live server-authorized tool grants…</p> : serverCapabilities ? <><ul>{(serverCapabilities[selected.id] ?? []).map(toolId => <li key={toolId}><span>{TOOL_LABELS[toolId]}</span><code>{toolId}</code></li>)}</ul><small>These grants are read from the server at runtime. A listed tool can still return no records or deny access; it does not grant access to another person's or institution's data.</small></> : <p role="alert">Live tool grants could not be verified. No cached or hardcoded tool list is presented as current. {capabilitiesError}</p>}
      </section>
      <p className="ai-product-boundary">This product uses the authenticated, tenant-scoped ULMS agent runtime. Review the starter prompt before sending it. Outputs are assistance, not institutional decisions or published records.</p>
    </div>
    <ChatAgentWorkspace key={selected.id} request={request} stream={stream}
      product={{ id: selected.id, title: selected.name, subtitle: selected.summary, initialPrompt: selected.prompt }}/>
  </section>;
  return <section className="ai-products-workspace" aria-label="ULMS AI education products">
    <header className="ai-products-header"><p className="eyebrow">ULMS AI EDUCATION ECOSYSTEM</p>
      <h2>AI product suite</h2>
      <p>Ten focused education products, each with a defined workflow and human-governed boundaries, using the shared authenticated ULMS agent foundation.</p>
      <div className="ai-provider-status" role="status" aria-live="polite" aria-label="AI provider configuration status">
        <strong>AI provider configuration</strong>
        {providerStatusLoading ? <span>Checking server configuration…</span>
          : providerStatusError ? <span className="ai-provider-status-unknown">Status unavailable: {providerStatusError}</span>
          : providerStatus?.configurationState === "invalid" ? <span className="ai-provider-status-unknown">Invalid configuration · check MAC or server runtime configuration</span>
          : providerStatus?.configurationState === "configured" ? <span className="ai-provider-status-configured">Configured · provider circuit {providerStatus.circuit.state}{providerStatus.circuit.consecutiveFailures > 0 ? ` · ${providerStatus.circuit.consecutiveFailures} consecutive failure${providerStatus.circuit.consecutiveFailures === 1 ? "" : "s"}` : ""}{providerStatus.circuit.retryAfterMs > 0 ? ` · retry in ${Math.ceil(providerStatus.circuit.retryAfterMs / 1000)}s` : providerStatus.circuit.state === "half-open" ? " · recovery probe available" : ""}</span>
          : <span className="ai-provider-status-unconfigured">Not configured · AI execution is unavailable</span>}
        <small>This reports server-side provider configuration only; it does not verify provider reachability, worker health, product connectors or production readiness.</small>
      </div>
    </header>
    <div className="ai-product-discovery">
      <label htmlFor="ai-product-search">Find an AI product</label>
      <input id="ai-product-search" type="search" value={query} onChange={event => setQuery(event.target.value)}
        placeholder="Search products, capabilities or categories" autoComplete="off"/>
      {query && <button className="btn secondary" type="button" aria-label="Clear AI product search"
        onClick={() => setQuery("")}>Clear search</button>}
      <p className="ai-product-result-count" role="status">Showing {visibleProducts.length} of {products.length} AI products</p>
    </div>
    {visibleProducts.length > 0
      ? <div className="ai-products-grid">
      {visibleProducts.map((product, index) => <article className="ai-product-card" key={product.id}>
        <div className="ai-product-card-top"><span className="ai-product-number">{String(index + 1).padStart(2, "0")}</span><span className="ai-product-category">{product.category}</span></div>
        <h3>{product.name}</h3><p>{product.summary}</p>
        <ul>{product.outcomes.map(outcome => <li key={outcome}>{outcome}</li>)}</ul>
        <button className="btn primary" type="button" onClick={() => setSelected(product)}>Open product workspace <span aria-hidden="true">→</span></button>
      </article>)}
    </div>
      : <p className="ai-product-empty" role="status">No AI products match “{query}”. Try a different product name, capability or category.</p>}
    <p className="ai-product-boundary">Specialist instructions and product-specific read-only tool grants are enforced by the server. External scholarly indexes, live labour-market feeds, finance and institutional analytics connectors, dedicated product evaluations and production acceptance remain outstanding; the research and essay products can search the tenant-scoped institutional library catalogue.</p>
  </section>;
}
