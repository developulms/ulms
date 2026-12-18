import { useMemo, useState } from "react";
import { MetricCard, PageHeader, SectionCard, StatusBadge } from "./ui/Primitives";

type ProviderId = "vercel" | "namecheap" | "bluehost" | "node-host";
type Environment = "development" | "staging" | "production";
const providers: { id: ProviderId; name: string; frontend: string; api: string; notes: string }[] = [
  { id: "vercel", name: "Vercel", frontend: "Deploy the static React/Vite build to Vercel.", api: "Run the NestJS API as a separately hosted Node.js service.", notes: "Configure an explicit HTTPS API origin and verified proxy/rewrite before using a same-origin /api route." },
  { id: "namecheap", name: "Namecheap", frontend: "Static frontend hosting can serve the built application.", api: "Node.js API hosting depends on the selected plan and runtime support.", notes: "Verify the purchased plan, Node.js version, process supervision and reverse-proxy support in the provider account." },
  { id: "bluehost", name: "Bluehost", frontend: "Static frontend hosting can serve the built application.", api: "Node.js API hosting depends on the selected plan and runtime support.", notes: "Verify the purchased plan, Node.js version, process supervision and reverse-proxy support in the provider account." },
  { id: "node-host", name: "Generic Node.js / container host", frontend: "Serve the static build through a TLS-enabled web server or reverse proxy.", api: "Host the NestJS API when Node.js runtime, process supervision and network requirements are met.", notes: "Verify TLS, managed secrets, health checks, backups, outbound MongoDB access and identity-provider connectivity." }
];
const httpsUrl = (value: string) => { try { return new URL(value).protocol === "https:"; } catch { return false; } };

export default function HostingDeploymentWorkspace() {
  const [providerId, setProviderId] = useState<ProviderId>("vercel");
  const [environment, setEnvironment] = useState<Environment>("staging");
  const [applicationUrl, setApplicationUrl] = useState("");
  const [apiUrl, setApiUrl] = useState("");
  const [issuer, setIssuer] = useState("");
  const [clientId, setClientId] = useState("");
  const provider = providers.find(item => item.id === providerId)!;
  const checks = useMemo(() => [
    { label: "Frontend build command", ready: true, detail: "pnpm --filter @ulms/web build → apps/web/dist" },
    { label: "API build command", ready: true, detail: "pnpm --filter @ulms/api build" },
    { label: "Public application URL", ready: httpsUrl(applicationUrl), detail: "A complete HTTPS URL is required." },
    { label: "Public API URL", ready: httpsUrl(apiUrl), detail: "A separately reachable HTTPS API origin is required." },
    { label: "OIDC issuer", ready: httpsUrl(issuer), detail: "Configure the public VITE_OIDC_ISSUER value." },
    { label: "OIDC public client ID", ready: clientId.trim().length > 0, detail: "Configure VITE_OIDC_CLIENT_ID; never place a client secret in the browser." },
    { label: "Production MongoDB secret", ready: false, detail: "Provision MONGODB_URI in the API host's secret manager; never expose it as a VITE_ variable." },
    { label: "Hosting provider authorization", ready: false, detail: "Connect and authorize the provider before attempting deployment." }
  ], [applicationUrl, apiUrl, issuer, clientId]);
  const readyCount = checks.filter(check => check.ready).length;
  const manifest = {
    schemaVersion: 1,
    project: "ULMS",
    provider: provider.id,
    environment,
    publicApplicationUrl: applicationUrl || null,
    publicApiBaseUrl: apiUrl || null,
    frontend: { root: "apps/web", buildCommand: "pnpm --filter @ulms/web build", outputDirectory: "apps/web/dist" },
    api: { root: "services/api", buildCommand: "pnpm --filter @ulms/api build", runtime: "Node.js >=20.19", productionStartCommand: "pnpm --filter @ulms/api start:prod" },
    publicEnvironmentVariables: { VITE_OIDC_ISSUER: issuer || null, VITE_OIDC_CLIENT_ID: clientId || null },
    secretEnvironmentVariableNames: ["MONGODB_URI", "OIDC_API_AUDIENCE", "OIDC_JWKS_URI"],
    execution: { credentialsConnected: false, deploymentExecuted: false }
  };

  return <div className="workspace-stack">
    <PageHeader eyebrow="ULMS ECOSYSTEM · HOSTING" title="Cloud & hosting" description="Prepare and validate deployment configuration across supported hosting profiles." status={<StatusBadge variant="warning">Readiness planning</StatusBadge>} />
    <div className="device-readiness-grid">
      <MetricCard label="Readiness checks passed" value={readyCount + "/" + checks.length} context="Based on configuration entered in this browser view." />
      <MetricCard label="Selected provider" value={provider.name} context="Provider profile only; no account connection is assumed." />
      <MetricCard label="Deployment execution" value="Not connected" context="No external deployment has been triggered." status={<StatusBadge>Planning only</StatusBadge>} />
    </div>
    <SectionCard title="Deployment target" description="Values remain in this browser view. They are not saved to ULMS or sent to a provider.">
      <div className="device-storage-metrics">
        <label className="ulms-form-field">Hosting provider<select value={providerId} onChange={event => setProviderId(event.target.value as ProviderId)}>{providers.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="ulms-form-field">Environment<select value={environment} onChange={event => setEnvironment(event.target.value as Environment)}><option value="development">Development</option><option value="staging">Staging</option><option value="production">Production</option></select></label>
        <label className="ulms-form-field">Public application URL<input type="url" value={applicationUrl} onChange={event => setApplicationUrl(event.target.value)} placeholder="https://lms.example.edu" /></label>
        <label className="ulms-form-field">Public API URL<input type="url" value={apiUrl} onChange={event => setApiUrl(event.target.value)} placeholder="https://api.example.edu" /></label>
        <label className="ulms-form-field">OIDC issuer<input type="url" value={issuer} onChange={event => setIssuer(event.target.value)} placeholder="https://identity.example.edu/" /></label>
        <label className="ulms-form-field">OIDC public client ID<input value={clientId} onChange={event => setClientId(event.target.value)} placeholder="ulms-web" /></label>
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
