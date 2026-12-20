export type MadDashboardOverview = {
  status: "ready";
  generatedAt: string;
  activePlatformGrants: number;
  pendingPlatformApprovals: number;
  activeTenantMemberships: number;
  tenantActivity: { totalTenants: number; provisioning: number; active: number; suspended: number; archived: number; createdLast24Hours: number; recordedActivityEventsLast24Hours: number };
  tenantActivity: { totalTenants: number; provisioning: number; active: number; suspended: number; archived: number; createdLast24Hours: number; recordedActivityEventsLast24Hours: number };
  demoDatasets: { total: number; enabled: number; disabled: number; hidden: number; visible: number; test: number; sandbox: number };
  platformAdminActions: { success: number; denied: number; failure: number };
};
export function isDashboardOverview(value: unknown): value is MadDashboardOverview;
