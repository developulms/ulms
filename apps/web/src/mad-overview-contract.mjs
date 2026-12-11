export type MadDashboardOverview = {
  status: "ready";
  generatedAt: string;
  activePlatformGrants: number;
  pendingPlatformApprovals: number;
  activeTenantMemberships: number;
  demoDatasets: {
    total: number;
    enabled: number;
    disabled: number;
    hidden: number;
    visible: number;
    test: number;
    sandbox: number;
  };
  platformAdminActions: {
    success: number;
    denied: number;
    failure: number;
  };
};

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

export function isDashboardOverview(value: unknown): value is MadDashboardOverview {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  const demo = candidate.demoDatasets;
  const actions = candidate.platformAdminActions;
  if (candidate.status !== "ready" || typeof candidate.generatedAt !== "string" ||
      !Number.isFinite(Date.parse(candidate.generatedAt)) ||
      !isCount(candidate.activePlatformGrants) ||
      !isCount(candidate.pendingPlatformApprovals) ||
      !isCount(candidate.activeTenantMemberships) ||
      !demo || typeof demo !== "object" || Array.isArray(demo) ||
      !actions || typeof actions !== "object" || Array.isArray(actions)) return false;
  const d = demo as Record<string, unknown>;
  const a = actions as Record<string, unknown>;
  if (!["total", "enabled", "disabled", "hidden", "visible", "test", "sandbox"].every(key => isCount(d[key])) ||
      !["success", "denied", "failure"].every(key => isCount(a[key]))) return false;
  return d.enabled + d.disabled === d.total &&
    d.hidden + d.visible === d.total &&
    d.test + d.sandbox === d.total;
}
