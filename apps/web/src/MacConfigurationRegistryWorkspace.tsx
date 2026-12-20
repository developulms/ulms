import { useEffect, useRef, useState } from "react";

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") || "/api";
type Scope = "platform" | "tenant";
type Configuration = { scope: Scope; tenantId: string | null; key: string; version: number; value: Record<string, unknown>; createdAt: string };
type PublishResult = { scope: Scope; tenantId: string | null; key: string; version: number; createdAt: string };

function isConfiguration(value: unknown): value is Configuration {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return (item.scope === "platform" || item.scope === "tenant") &&
    (item.tenantId === null || typeof item.tenantId === "string") &&
    typeof item.key === "string" && Number.isSafeInteger(item.version) && Number(item.version) > 0 &&
    Boolean(item.value) && typeof item.value === "object" && !Array.isArray(item.value) &&
    typeof item.createdAt === "string" && Number.isFinite(Date.parse(item.createdAt));
}

function isPublishResult(value: unknown): value is PublishResult {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return (item.scope === "platform" || item.scope === "tenant") &&
    (item.tenantId === null || typeof item.tenantId === "string") &&
    typeof item.key === "string" && Number.isSafeInteger(item.version) && Number(item.version) > 0 &&
    typeof item.createdAt === "string" && Number.isFinite(Date.parse(item.createdAt));
}

export function MacConfigurationRegistryWorkspace({ accessToken }: { accessToken?: string }) {
  const [scope, setScope] = useState<Scope>("platform");
  const [tenantId, setTenantId] = useState("");
  const [key, setKey] = useState("platform.branding");
  const [valueText, setValueText] = useState('{"displayName":"ULMS"}');
  const [reason, setReason] = useState("");
  const [current, setCurrent] = useState<Configuration | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "saving" | "unauthorized" | "unavailable">("idle");
  const [message, setMessage] = useState("");
  const sequence = useRef(0);
  const tokenRef = useRef(accessToken);
  tokenRef.current = accessToken;

  useEffect(() => {
    setCurrent(null);
    setMessage("");
    setStatus(accessToken ? "idle" : "unauthorized");
  }, [accessToken]);

  async function loadCurrent() {
    if (!accessToken) {
      setStatus("unauthorized");
      setMessage("A signed-in platform administrator session is required.");
      return;
    }
    const currentSequence = ++sequence.current;
    const controller = new AbortController();
    setStatus("loading");
    setMessage("");
    try {
      const response = await fetch(API_BASE + "/platform/mac/configurations/read-current", {
        method: "POST", credentials: "omit", cache: "no-store", signal: controller.signal,
        headers: { Authorization: "Bearer " + accessToken, Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ scope, tenantId: scope === "tenant" ? tenantId : null, key })
      });
      if (currentSequence !== sequence.current || tokenRef.current !== accessToken) return;
      if (response.status === 401 || response.status === 403) throw new Error("unauthorized");
      if (!response.ok) throw new Error("unavailable");
      const payload: unknown = await response.json();
      if (payload === null) {
        setCurrent(null);
        setStatus("ready");
        setMessage("No current version exists for this configuration key.");
        return;
      }
      if (!isConfiguration(payload)) throw new Error("The configuration response failed integrity validation.");
      setCurrent(payload);
      setStatus("ready");
      setMessage("Current configuration loaded. Reads are recorded in the platform audit trail.");
    } catch (error) {
      if (controller.signal.aborted || currentSequence !== sequence.current) return;
      setCurrent(null);
      setStatus(error instanceof Error && error.message === "unauthorized" ? "unauthorized" : "unavailable");
      setMessage(error instanceof Error && error.message !== "unauthorized" && error.message !== "unavailable"
        ? error.message
        : error instanceof Error && error.message === "unauthorized"
          ? "Configuration read requires the platform.configuration.read grant."
          : "Configuration registry is unavailable. No cached or sample values are displayed.");
    }
  }

  async function publishVersion() {
    if (!accessToken) {
      setStatus("unauthorized");
      setMessage("A signed-in platform administrator session is required.");
      return;
    }
    let parsedValue: unknown;
    try {
      parsedValue = JSON.parse(valueText);
    } catch {
      setMessage("Enter a valid JSON object before publishing.");
      return;
    }
    if (!parsedValue || typeof parsedValue !== "object" || Array.isArray(parsedValue)) {
      setMessage("Configuration must be a JSON object.");
      return;
    }
    if (!reason.trim()) {
      setMessage("A change reason is required.");
      return;
    }
    const expectedToken = accessToken;
    const currentSequence = ++sequence.current;
    setStatus("saving");
    setMessage("");
    try {
      const response = await fetch(API_BASE + "/platform/mac/configurations", {
        method: "POST", credentials: "omit", cache: "no-store",
        headers: { Authorization: "Bearer " + accessToken, Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ scope, tenantId: scope === "tenant" ? tenantId : null, key, value: parsedValue, reason: reason.trim() })
      });
      if (currentSequence !== sequence.current || tokenRef.current !== expectedToken) return;
      if (response.status === 401 || response.status === 403) throw new Error("unauthorized");
      if (!response.ok) throw new Error("unavailable");
      const payload: unknown = await response.json();
      if (!isPublishResult(payload)) throw new Error("The publish response failed integrity validation.");
      setReason("");
      setStatus("ready");
      setMessage("Published immutable configuration version " + payload.version + ". Audit evidence was committed with the version.");
      await loadCurrent();
    } catch (error) {
      if (currentSequence !== sequence.current || tokenRef.current !== expectedToken) return;
      setStatus(error instanceof Error && error.message === "unauthorized" ? "unauthorized" : "unavailable");
      setMessage(error instanceof Error && error.message === "unauthorized"
        ? "Publishing requires recent signed MFA and the platform.configuration.manage grant."
        : "Configuration could not be published. Verify authorization and retry; no success is assumed.");
    }
  }

  return <section className="mac-panel" aria-labelledby="mac-config-registry-title">
    <div className="mac-section-heading">
      <div>
        <p className="eyebrow">ULMS · MASTER ADMIN CONSOLE</p>
        <h2 id="mac-config-registry-title">Platform configuration registry</h2>
        <p className="mac-muted">Publish immutable, scoped configuration versions. Secret values are rejected; use managed secret references. All reads and writes are audited.</p>
      </div>
      <span className="mac-status-pill">{status === "ready" ? "API CONNECTED" : status === "loading" || status === "saving" ? "WORKING" : status === "unauthorized" ? "RESTRICTED" : "LIVE API"}</span>
    </div>
    {!accessToken && <p className="mac-alert" role="alert">Sign in with a platform administrator account to use this registry.</p>}
    <div className="mac-policy-grid">
      <label className="mac-muted">Configuration scope
        <select value={scope} onChange={event => { setScope(event.target.value as Scope); setCurrent(null); }}>
          <option value="platform">Platform</option><option value="tenant">Tenant</option>
        </select>
      </label>
      {scope === "tenant" && <label className="mac-muted">Tenant slug
        <input value={tenantId} onChange={event => setTenantId(event.target.value)} autoComplete="off" placeholder="north-campus" />
      </label>}
      <label className="mac-muted">Configuration key
        <input value={key} onChange={event => setKey(event.target.value)} autoComplete="off" placeholder="platform.branding" />
      </label>
    </div>
    <div className="mac-actions">
      <button type="button" disabled={!accessToken || status === "loading" || status === "saving" || !key.trim() || (scope === "tenant" && !tenantId.trim())} onClick={() => void loadCurrent()}>Load current version</button>
    </div>
    {current && <article className="mac-dataset" aria-label="Current configuration version">
      <div className="mac-dataset-top"><strong>{current.key}</strong><span className="mac-status-pill">VERSION {current.version}</span></div>
      <p className="mac-muted">{current.scope === "tenant" ? "Tenant: " + current.tenantId : "Platform scope"} · Published {new Date(current.createdAt).toLocaleString()}</p>
      <pre className="mac-code-block">{JSON.stringify(current.value, null, 2)}</pre>
    </article>}
    <div className="mac-policy-grid">
      <label className="mac-muted">New configuration value (JSON object)
        <textarea value={valueText} onChange={event => setValueText(event.target.value)} rows={8} spellCheck={false} autoCapitalize="off" />
      </label>
      <label className="mac-muted">Change reason
        <textarea value={reason} onChange={event => setReason(event.target.value)} rows={3} maxLength={500} placeholder="Describe the approved configuration change" />
      </label>
    </div>
    <div className="mac-actions">
      <button type="button" disabled={!accessToken || status === "saving" || status === "loading" || !key.trim() || (scope === "tenant" && !tenantId.trim()) || reason.trim().length < 8} onClick={() => void publishVersion()}>Publish new version</button>
      <span className="mac-muted">Write access requires recent MFA and a separate platform configuration grant.</span>
    </div>
    {message && <p className="mac-muted" role="status">{message}</p>}
  </section>;
}
