function isCount(value) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isUtcTimestamp(value) {
  if (typeof value !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString().replace(/\.\d{3}Z$/, "Z") ===
    value.replace(/\.\d{1,3}Z$/, "Z");
}

export function isDashboardOverview(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value;
  const demo = candidate.demoDatasets;
  const actions = candidate.platformAdminActions;
  const tenantActivity = candidate.tenantActivity;
  if (candidate.status !== "ready" || !isUtcTimestamp(candidate.generatedAt) ||
      !isCount(candidate.activePlatformGrants) ||
      !isCount(candidate.pendingPlatformApprovals) ||
      !isCount(candidate.activeTenantMemberships) ||
      !tenantActivity || typeof tenantActivity !== "object" || Array.isArray(tenantActivity) ||
      !["totalTenants", "provisioning", "active", "suspended", "archived", "createdLast24Hours", "recordedActivityEventsLast24Hours"].every(key => isCount(tenantActivity[key])) ||
      !demo || typeof demo !== "object" || Array.isArray(demo) ||
      !actions || typeof actions !== "object" || Array.isArray(actions)) return false;
  const d = demo;
  const a = actions;
  if (!["total", "enabled", "disabled", "hidden", "visible", "test", "sandbox"].every(key => isCount(d[key])) ||
      !["success", "denied", "failure"].every(key => isCount(a[key]))) return false;
  return tenantActivity.provisioning + tenantActivity.active + tenantActivity.suspended + tenantActivity.archived === tenantActivity.totalTenants &&
    tenantActivity.createdLast24Hours <= tenantActivity.totalTenants &&
    d.enabled + d.disabled === d.total &&
    d.hidden + d.visible === d.total &&
    d.test + d.sandbox === d.total;
}

function plainRecord(value) {
  return !!value && typeof value === "object" && !Array.isArray(value) &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}
function exactKeys(value, keys) {
  return Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}
export function isHealthLiveness(value) {
  return plainRecord(value) && exactKeys(value, ["status", "service"]) &&
    value.status === "ok" && value.service === "ulms-api";
}
export function isHealthReadiness(value) {
  return plainRecord(value) && exactKeys(value, ["status", "database", "authentication"]) &&
    value.status === "ready" && value.database === "connected" && value.authentication === "configured";
}
