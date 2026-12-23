import { useEffect, useState, type FormEvent } from "react";
import { MetricCard, PageHeader, SectionCard, StatusBadge } from "./ui/Primitives";

type ProviderId = "aws" | "azure" | "gcp" | "cloudflare" | "vercel" | "netlify" | "github-pages" | "namecheap" | "bluehost" | "render" | "railway" | "digitalocean";
type Environment = "development" | "staging" | "production";
type HostingRequest = <T>(path: string, init?: RequestInit) => Promise<T>;
type ProviderRecord = {
  providerId: ProviderId;
  version: string;
  status: "active" | "suspended";
  regions: string[];
  resourceTypes: string[];
  capabilities: string[];
  credentialRef: string;
  publishedAt: string;
  registeredBy: string;
  registeredAt: string;
};
const providerOptions: { id: ProviderId; name: string; frontend: string; api: string; notes: string }[] = [
  { id: "aws", name: "Amazon Web Services", frontend: "Static web and edge delivery depend on the selected service.", api: "API, worker, database and network capabilities must be certified independently.", notes: "No provider account connection is implied by this registry entry." },
  { id: "azure", name: "Microsoft Azure", frontend: "Static web and edge delivery depend on the selected service.", api: "API, worker, database and network capabilities must be certified independently.", notes: "No provider account connection is implied by this registry entry." },
  { id: "gcp", name: "Google Cloud", frontend: "Static web and edge delivery depend on the selected service.", api: "API, worker, database and network capabilities must be certified independently.", notes: "No provider account connection is implied by this registry entry." },
  { id: "cloudflare", name: "Cloudflare", frontend: "Static and edge delivery depend on the selected product.", api: "Do not infer long-running API or worker capabilities from static hosting.", notes: "Verify the account, plan, region and runtime limits." },
  { id: "vercel", name: "Vercel", frontend: "Deploy the static React/Vite build to Vercel.", api: "Run the NestJS API as a separately hosted Node.js service.", notes: "Configure an explicit HTTPS API origin and verified proxy/rewrite before using a same-origin /api route." },
  { id: "netlify", name: "Netlify", frontend: "Static web hosting and edge capabilities depend on the plan.", api: "Verify function/runtime constraints separately from static hosting.", notes: "No provider account connection is implied by this registry entry." },
  { id: "github-pages", name: "GitHub Pages", frontend: "Static frontend hosting only.", api: "Host the NestJS API, workers and database separately.", notes: "Static hosting does not imply API, worker or private-network capability." },
  { id: "namecheap", name: "Namecheap", frontend: "Static frontend hosting can serve the built application.", api: "Node.js API hosting depends on the selected plan and runtime support.", notes: "Verify the purchased plan, Node.js version, process supervision and reverse-proxy support in the provider account." },
  { id: "bluehost", name: "Bluehost", frontend: "Static frontend hosting can serve the built application.", api: "Node.js API hosting depends on the selected plan and runtime support.", notes: "Verify the purchased plan, Node.js version, process supervision and reverse-proxy support in the provider account." },
  { id: "render", name: "Render", frontend: "Static sites and services have separate capability profiles.", api: "Verify API, worker, database and private-network features for the selected plan.", notes: "No provider account connection is implied by this registry entry." },
  { id: "railway", name: "Railway", frontend: "Static delivery depends on the selected deployment profile.", api: "Verify service, worker, database and networking capabilities per project.", notes: "No provider account connection is implied by this registry entry." },
  { id: "digitalocean", name: "DigitalOcean", frontend: "Static delivery depends on the selected product.", api: "Verify app platform, worker, managed database and network capabilities.", notes: "No provider account connection is implied by this registry entry." }
];
const resourceOptions = ["static-site", "web-app", "api-service", "worker", "mongodb-cluster", "object-storage", "queue", "identity-service", "observability"];
const capabilityOptions = ["provision", "scale", "backup", "restore", "network-policy", "static-web", "spa-fallback", "custom-domain", "managed-tls", "node-runtime", "oci-runtime", "long-running-process", "scheduled-jobs", "websockets", "private-network", "managed-mongodb", "object-storage", "queue", "secret-manager", "metrics", "logs", "snapshots"];
const httpsUrl = (value: string) => { try { return new URL(value).protocol === "https:"; } catch { return false; } };

export default function HostingDeploymentWorkspace({ request }: { request: HostingRequest }) {
  const [providerId, setProviderId] = useState<ProviderId>("vercel");
  const [environment, setEnvironment] = useState<Environment>("staging");
  const [applicationUrl, setApplicationUrl] = useState("");
  const [apiUrl, setApiUrl] = useState("");
  const [issuer, setIssuer] = useState("");
  const [clientId, setClientId] = useState("");
  const [registered, setRegistered] = useState<ProviderRecord[]>([]);
  const [registryState, setRegistryState] = useState<"loading" | "ready" | "unavailable">("loading");
  const [registryMessage, setRegistryMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [registryProvider, setRegistryProvider] = useState<ProviderId>("vercel");
  const [version, setVersion] = useState("1.0.0");
  const [region, setRegion] = useState("global");
  const [resourceType, setResourceType] = useState("static-site");
  const [capability, setCapability] = useState("static-web");
  const [credentialRef, setCredentialRef] = useState("");
  const provider = providerOptions.find(item => item.id === providerId)!;
  const checks = [
    { label: "Frontend build command", ready: true, detail: "pnpm --filter @ulms/web build → apps/web/dist" },
    { label: "API build command", ready: true, detail: "pnpm --filter @ulms/api build" },
    { label: "Public application URL", ready: httpsUrl(applicationUrl), detail: "A complete HTTPS URL is required." },
    { label: "Public API URL", ready: httpsUrl(apiUrl), detail: "A separately reachable HTTPS API origin is required." },
    { label: "OIDC issuer", ready: httpsUrl(issuer), detail: "Configure the public VITE_OIDC_ISSUER value." },
    { label: "OIDC public client ID", ready: clientId.trim().length > 0, detail: "Configure VITE_OIDC_CLIENT_ID; never place a client secret in the browser." },
    { label: "Production MongoDB secret", ready: false, detail: "Provision MONGODB_URI in the API host's secret manager; never expose it as a VITE_ variable." },
    { label: "Certified provider adapter", ready: false, detail: "Registry metadata is not proof of account authorization or adapter certification." }
  ];
  const readyCount = checks.filter(check => check.ready).length;
  const refreshRegistry = async (signal?: AbortSignal) => {
    try {
      const result = await request<{ items: ProviderRecord[] }>("/platform/mac/hosting/providers?limit=50&offset=0", { signal });
      setRegistered(result.items);
      setRegistryState("ready");
      setRegistryMessage("");
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setRegistryState("unavailable");
      setRegistryMessage("Provider registry could not be loaded. Confirm the platform grant, recent MFA step-up and API availability.");
    }
  };
  useEffect(() => {
    const controller = new AbortController();
    void refreshRegistry(controller.signal);
    return () => controller.abort();
  }, [request]);
  const manifest = {
    schemaVersion: 1,
    project: "ULMS",
    provider: provider.id,
    environment,
    publicApplicationUrl: applicationUrl || null,
    publicApiBaseUrl: apiUrl || null,
    frontend: { root: "apps/web", buildCommand: "pnpm --filter @ulms/web build", outputDirectory: "apps/web/dist" },
    api: { root: "services/api", buildCommand: "pnpm --filter @ulms/api build", runtime: "Node.js >=20.19", productionStartCommand: "pnpm --filter @ulms/api start" },
    publicEnvironmentVariables: { VITE_OIDC_ISSUER: issuer || null, VITE_OIDC_CLIENT_ID: clientId || null },
    secretEnvironmentVariableNames: ["MONGODB_URI", "OIDC_API_AUDIENCE", "OIDC_JWKS_URI"],
    execution: { credentialsConnected: false, deploymentExecuted: false }
  };
  async function registerProvider(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setRegistryMessage("");
    try {
      await request("/platform/mac/hosting/providers", {
        method: "POST",
        body: JSON.stringify({
          providerId: registryProvider,
          version,
          status: "active",
          regions: [region],
          resourceTypes: [resourceType],
          capabilities: [capability],
          credentialRef,
          publishedAt: new Date().toISOString()
        })
      });
      setRegistryMessage("Provider capability manifest registered. This does not connect the account or execute a deployment.");
      setCredentialRef("");
      await refreshRegistry();
    } catch (error) {
      setRegistryMessage(error instanceof Error && error.message === "AUTH"
        ? "Registration denied. A verified platform-admin grant and recent MFA step-up are required."
        : "Registration failed. Check the manifest, duplicate provider ID, permissions and API availability.");
    } finally {
      setSaving(false);
    }
  }

  return <div className="workspace-stack">
    <PageHeader eyebrow="ULMS ECOSYSTEM · HOSTING" title="Cloud & hosting" description="Prepare deployment configuration and govern provider capability metadata through MAC." status={<StatusBadge variant="warning">Provider registry · no live deployment</StatusBadge>} />
    <div className="device-readiness-grid">
      <MetricCard label="Readiness checks passed" value={readyCount + "/" + checks.length} context="Based on configuration entered in this browser view." />
      <MetricCard label="Selected provider" value={provider.name} context="Provider profile only; no account connection is assumed." />
      <MetricCard label="Registered provider profiles" value={String(registered.length)} context="Metadata records only; no provider adapter is certified by registration." status={<StatusBadge>{registryState === "ready" ? "Registry loaded" : registryState === "loading" ? "Loading" : "Unavailable"}</StatusBadge>} />
    </div>
    <SectionCard title="Deployment target" description="Values remain in this browser view. They are not saved to ULMS or sent to a provider.">
      <div className="form-grid">
        <label className="mac-field">Hosting provider<select value={providerId} onChange={event => setProviderId(event.target.value as ProviderId)}>{providerOptions.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="mac-field">Environment<select value={environment} onChange={event => setEnvironment(event.target.value as Environment)}><option value="development">Development</option><option value="staging">Staging</option><option value="production">Production</option></select></label>
        <label className="mac-field">Public application URL<input type="url" value={applicationUrl} onChange={event => setApplicationUrl(event.target.value)} placeholder="https://lms.example.edu" /></label>
        <label className="mac-field">Public API URL<input type="url" value={apiUrl} onChange={event => setApiUrl(event.target.value)} placeholder="https://api.example.edu" /></label>
        <label className="mac-field">OIDC issuer<input type="url" value={issuer} onChange={event => setIssuer(event.target.value)} placeholder="https://identity.example.edu/" /></label>
        <label className="mac-field">OIDC public client ID<input value={clientId} onChange={event => setClientId(event.target.value)} placeholder="ulms-web" /></label>
      </div>
    </SectionCard>
    <SectionCard title="Privileged provider registry" description="Server-backed MAC metadata. Registration requires a platform hosting grant and recent MFA. Only secret-manager references are stored; this API does not connect provider accounts or deploy resources.">
      {registryMessage && <p role="status" className="form-hint">{registryMessage}</p>}
      <form className="form-grid" onSubmit={registerProvider}>
        <label className="mac-field">Provider<select value={registryProvider} onChange={event => setRegistryProvider(event.target.value as ProviderId)}>{providerOptions.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="mac-field">Manifest version<input required pattern="(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)" value={version} onChange={event => setVersion(event.target.value)} /></label>
        <label className="mac-field">Region<input required maxLength={32} pattern="[a-z0-9][a-z0-9-]*" value={region} onChange={event => setRegion(event.target.value)} /></label>
        <label className="mac-field">Resource type<select value={resourceType} onChange={event => setResourceType(event.target.value)}>{resourceOptions.map(item => <option key={item}>{item}</option>)}</select></label>
        <label className="mac-field">Capability<select value={capability} onChange={event => setCapability(event.target.value)}>{capabilityOptions.map(item => <option key={item}>{item}</option>)}</select></label>
        <label className="mac-field">Secret-manager reference<input required maxLength={198} value={credentialRef} onChange={event => setCredentialRef(event.target.value)} placeholder="vault://ulms/providers/example/prod" /></label>
        <button className="btn" type="submit" disabled={saving}>{saving ? "Registering…" : "Register capability manifest"}</button>
      </form>
      <div aria-live="polite">
        {registryState === "loading" ? <p className="form-hint">Loading registered provider metadata…</p> : registryState === "unavailable" ? <p className="form-hint">Provider registry unavailable; no local fallback is presented as server data.</p> : registered.length === 0 ? <p className="form-hint">No provider manifests are registered.</p> : <ul className="hosting-check-list">{registered.map(item => <li className="hosting-check" key={item.providerId}><StatusBadge variant={item.status === "active" ? "success" : "warning"}>{item.status}</StatusBadge><div><strong>{item.providerId} · v{item.version}</strong><p>{item.regions.join(", ")} · {item.resourceTypes.join(", ")} · {item.capabilities.join(", ")}</p><p className="form-hint">Secret reference: {item.credentialRef} · Registered {new Date(item.registeredAt).toLocaleString()}</p></div></li>)}</ul>}
      </div>
    </SectionCard>
    <SectionCard title={provider.name + " deployment profile"}>
      <p>{provider.frontend}</p><p>{provider.api}</p><p>{provider.notes}</p>
    </SectionCard>
    <SectionCard title="Readiness validation" description="A passed check confirms repository/configuration evidence only, not a live deployment.">
      <ul className="hosting-check-list">{checks.map(check => <li className="hosting-check" key={check.label}><StatusBadge variant={check.ready ? "success" : "warning"}>{check.ready ? "Ready" : "Blocked"}</StatusBadge><div><strong>{check.label}</strong><p>{check.detail}</p></div></li>)}</ul>
    </SectionCard>
    <SectionCard title="Deployment manifest" description="Provider-neutral planning output. Contains public values and secret names, never secret values.">
      <pre className="hosting-manifest"><code>{JSON.stringify(manifest, null, 2)}</code></pre>
      <p className="form-hint">This is not a provider API payload. No credentials, private keys, MongoDB URI or deployment action are stored or transmitted.</p>
    </SectionCard>
  </div>;
}
