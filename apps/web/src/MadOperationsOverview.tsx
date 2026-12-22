import { useCallback, useEffect, useRef, useState } from 'react';
import { isDashboardOverview, isHealthLiveness, isHealthReadiness, type MadDashboardOverview } from "./mad-overview-contract.mjs";
import { DashboardGrid, FeedbackPanel, MetricCard, PageHeader, SectionCard, StatusBadge, WorkspaceTabs } from './ui/Primitives';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '/api';

export interface MadOperationsOverviewProps {
  /** Supplied by the verified OIDC session provider; never persisted by this component. */
  accessToken?: string;
}



export function MadOperationsOverview({ accessToken }: MadOperationsOverviewProps) {
  const [overview, setOverview] = useState<MadDashboardOverview | null>(null);
  const [health, setHealth] = useState<{ liveness: "healthy" | "unknown"; readiness: "ready" | "unavailable" | "unknown"; checkedAt: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const requestSequence = useRef(0);

  const refreshHealth = useCallback(async (sequence: number) => {
    const request = (path: string) => fetch(API_BASE + path, { headers: { Accept: "application/json" }, credentials: "omit", cache: "no-store" }).catch(() => null);
    const [liveResponse, readyResponse] = await Promise.all([request("/health/live"), request("/health/ready")]);
    const [livePayload, readyPayload] = await Promise.all([
      liveResponse?.ok ? liveResponse.json().catch(() => null) : Promise.resolve(null),
      readyResponse?.ok ? readyResponse.json().catch(() => null) : Promise.resolve(null)
    ]);
    if (sequence !== requestSequence.current) return;
    setHealth({
      liveness: liveResponse?.ok && isHealthLiveness(livePayload) ? "healthy" : "unknown",
      readiness: readyResponse?.status === 503 ? "unavailable" : readyResponse?.ok && isHealthReadiness(readyPayload) ? "ready" : "unknown",
      checkedAt: new Date().toISOString()
    });
  }, []);

  const refresh = useCallback(async (preserveCurrent = false) => {
    const sequence = ++requestSequence.current;
    if (!accessToken) {
      setOverview(null);
      setHealth(null);
      setError('Connect a verified platform administrator OIDC session to view operational metrics.');
      setBusy(false);
      return;
    }
    // Never leave aggregate metrics from a prior administrator session visible while a new session is being verified.
    if (!preserveCurrent) { setOverview(null); setHealth(null); }
    void refreshHealth(sequence);
    setBusy(true);
    setError('');
    try {
      const response = await fetch(API_BASE + '/platform/mad/overview', {
        headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
        credentials: 'omit', cache: 'no-store',
      });
      if (sequence !== requestSequence.current) return;
      if (response.status === 401 || response.status === 403) {
        throw new Error('Access denied. An active platform-admin grant and recent MFA step-up are required.');
      }
      if (response.status === 404) {
        throw new Error('The MAD overview API is not registered in the current backend release. No operational metrics can be displayed until the authenticated platform overview endpoint is deployed.');
      }
      if (response.status === 503) {
        throw new Error('The MAD overview is unavailable because database readiness or audit evidence could not be confirmed.');
      }
      if (!response.ok) throw new Error(`MAD overview request failed (${response.status}).`);
      const result: unknown = await response.json();
      if (sequence !== requestSequence.current) return;
      if (!isDashboardOverview(result)) throw new Error('MAD overview returned an invalid aggregate response.');
      setOverview(result);
    } catch (cause) {
      if (sequence !== requestSequence.current) return;
      setOverview(null);
      setError(cause instanceof Error ? cause.message : 'Unable to load the MAD overview.');
    } finally {
      if (sequence === requestSequence.current) setBusy(false);
    }
  }, [accessToken, refreshHealth]);

  useEffect(() => {
    void refresh();
    return () => { requestSequence.current += 1; };
  }, [refresh]);

  // Keep the operational overview current while the dashboard is visible, without polling background tabs.
  useEffect(() => {
    if (!accessToken) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh(true);
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [accessToken, refresh]);

  if (!accessToken) {
    return (
      <main className="mac-shell">
        <PageHeader eyebrow="ULMS · Master Admin Dashboard" title="Platform operations overview"
          description="Read-only visibility into platform operations and MAC-governed demo-data status." />
        <FeedbackPanel kind="denied" title="Administrator session required"
          message="Sign in with a verified platform administrator account. The overview requires an active grant and recent MFA." />
      </main>
    );
  }

  return (
    <main className="mac-shell">
      <PageHeader
        eyebrow="ULMS · Master Admin Dashboard"
        title="Platform operations overview"
        description="Aggregate, read-only operational visibility. Administrative changes remain in MAC."
        status={overview ? <StatusBadge variant="success">Live aggregate</StatusBadge> : <StatusBadge variant="neutral">Awaiting data</StatusBadge>}
        actions={<button type="button" onClick={() => void refresh()} disabled={busy}>Refresh overview</button>}
      />

      {error && <FeedbackPanel kind="error" title="Overview unavailable" message={error} />}
      {busy && <FeedbackPanel kind="loading" title="Loading platform overview" message="Retrieving authorized aggregate metrics." />}
      {overview && (
        <>
          <p className="mac-muted mad-generated">Generated {new Date(overview.generatedAt).toLocaleString()}</p>
          <SectionCard title="Core service health" description="Live liveness and readiness checks for the API instance serving this dashboard. Readiness covers MongoDB connectivity and trusted authentication-provider configuration.">
            <DashboardGrid columns={3}>
              <MetricCard label="API liveness" value={health?.liveness === "healthy" ? "Healthy" : "Unknown"} />
              <MetricCard label="API readiness" value={health?.readiness === "ready" ? "Ready" : health?.readiness === "unavailable" ? "Unavailable" : "Unknown"} />
              <MetricCard label="Last health check" value={health ? new Date(health.checkedAt).toLocaleTimeString() : "Not checked"} />
            </DashboardGrid>
            <p className="mac-footnote">This is a live check of the serving API instance, not cluster-wide or historical uptime. It does not yet report worker, queue, provider, infrastructure, SLI/SLO or incident health; those require the OPS-002/OPS-003 telemetry and alert integrations.</p>
          </SectionCard>
          <SectionCard title="Tenant onboarding and lifecycle" description="Authoritative aggregate counts from the tenant registry. Activity-event count reflects only events recorded in the tenant activity projection.">
            <DashboardGrid columns={3}>
              <MetricCard label="Total tenants" value={overview.tenantActivity.totalTenants} />
              <MetricCard label="Provisioning" value={overview.tenantActivity.provisioning} />
              <MetricCard label="Active tenants" value={overview.tenantActivity.active} />
              <MetricCard label="Suspended tenants" value={overview.tenantActivity.suspended} />
              <MetricCard label="Archived tenants" value={overview.tenantActivity.archived} />
              <MetricCard label="Created in last 24 hours" value={overview.tenantActivity.createdLast24Hours} />
              <MetricCard label="Recorded activity events · 24h" value={overview.tenantActivity.recordedActivityEventsLast24Hours} />
            </DashboardGrid>
          </SectionCard>
          <SectionCard title="Platform summary" description="Current aggregate operational indicators.">
            <DashboardGrid columns={3}>
              <MetricCard label="Active platform grants" value={overview.activePlatformGrants} />
              <MetricCard label="Pending demo-data approvals" value={overview.pendingPlatformApprovals} />
              <MetricCard label="Active tenant memberships" value={overview.activeTenantMemberships} />
            </DashboardGrid>
          </SectionCard>
          <WorkspaceTabs label="Platform operations detail" tabs={[
            { id: 'demo-data', label: 'Demo-data governance', content: (
              <SectionCard title="MAC demo-data status" description="Aggregate counts only. Use MAC for approved lifecycle operations.">
                <p className="mac-muted">{overview.demoDatasets.total} datasets across TEST and SANDBOX governance.</p>
                <DashboardGrid columns={3}>
                  <MetricCard label="Enabled demo datasets" value={overview.demoDatasets.enabled} />
                  <MetricCard label="Disabled demo datasets" value={overview.demoDatasets.disabled} />
                  <MetricCard label="Visible demo datasets" value={overview.demoDatasets.visible} />
                  <MetricCard label="Hidden demo datasets" value={overview.demoDatasets.hidden} />
                  <MetricCard label="TEST demo datasets" value={overview.demoDatasets.test} />
                  <MetricCard label="SANDBOX demo datasets" value={overview.demoDatasets.sandbox} />
                </DashboardGrid>
              </SectionCard>
            )},
            { id: 'audit-outcomes', label: 'Administrative audit', content: (
              <SectionCard title="Platform-admin action outcomes" description="Integrity-protected platform-admin audit outcomes over the previous 24 hours.">
                <DashboardGrid columns={3}>
                  <MetricCard label="Success platform-admin actions" value={overview.platformAdminActions.success} />
                  <MetricCard label="Denied platform-admin actions" value={overview.platformAdminActions.denied} />
                  <MetricCard label="Failure platform-admin actions" value={overview.platformAdminActions.failure} />
                </DashboardGrid>
              </SectionCard>
            )},
          ]} />
          <p className="mac-footnote">MAD is read-only. It does not create, enable, disable, hide, unhide or remove demo data, and it does not expose fixture records or personal identifiers.</p>
        </>
      )}
    </main>
  );
}
