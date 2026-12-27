import { types as utilTypes } from "node:util";

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const SHA256 = /^[a-f0-9]{64}$/;
// Catalogue identifiers are not proof of a live connector. Each service/plan still
// requires capability evidence from a provider adapter before deployment.
const PROVIDERS = new Set([
  "aws", "azure", "gcp", "cloudflare", "vercel", "netlify", "github-pages",
  "namecheap", "bluehost", "render", "railway", "digitalocean"
]);
const RESOURCES = new Set([
  "static-site", "web-app", "api-service", "worker", "mongodb-cluster",
  "object-storage", "queue", "identity-service", "observability"
]);
const CAPABILITIES = new Set([
  "provision", "scale", "backup", "restore", "network-policy",
  "static-web", "spa-fallback", "custom-domain", "managed-tls",
  "node-runtime", "oci-runtime", "long-running-process", "scheduled-jobs",
  "websockets", "private-network", "managed-mongodb", "object-storage",
  "queue", "secret-manager", "metrics", "logs", "snapshots"
]);
const ENVIRONMENTS = new Set(["development", "preview", "production"]);
const CLASSIFICATIONS = new Set(["public", "internal", "confidential", "restricted"]);
function record(value: unknown): value is Record<string, any> {
  if (!value || typeof value !== "object" || Array.isArray(value) || utilTypes.isProxy(value)) return false;
  try {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return false;
    return Reflect.ownKeys(value).every(key => {
      if (typeof key !== "string") return false;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      return Boolean(descriptor?.enumerable && Object.prototype.hasOwnProperty.call(descriptor, "value"));
    });
  } catch { return false; }
}
function exactKeys(value: Record<string, any>, allowed: string[]): boolean {
  try {
    const keys = Reflect.ownKeys(value);
    return keys.length === allowed.length && keys.every(key => typeof key === "string" && allowed.includes(key));
  } catch { return false; }
}
function safeDenseArray(value: unknown): value is unknown[] {
  if (!Array.isArray(value) || utilTypes.isProxy(value)) return false;
  try {
    if (Object.getPrototypeOf(value) !== Array.prototype) return false;
    const keys = Reflect.ownKeys(value);
    if (keys.length !== value.length + 1) return false;
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor?.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value")) return false;
    }
    const length = Object.getOwnPropertyDescriptor(value, "length");
    return Boolean(length && !length.enumerable && length.value === value.length);
  } catch { return false; }
}
function semver(value: unknown): value is string {
  return typeof value === "string" && /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(value);
}
function instant(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) return false;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && new Date(ms).toISOString().replace(/\.000Z$/, "Z") === value.replace(/\.000Z$/, "Z");
}
function safeCredentialRef(value: unknown): value is string {
  return typeof value === "string" && /^(?:vault|secret):\/\/[A-Za-z0-9][A-Za-z0-9._/-]{0,190}$/.test(value) && !value.includes("..");
}
function invalid(reason: string) {
  return Object.freeze({ allowed: false as const, reason });
}

/** Provider metadata only. Credentials are references; no secret is resolved or returned. */
export function createHostingProviderManifest(input: unknown) {
  if (!record(input) || !exactKeys(input, [
    "providerId", "version", "status", "regions", "resourceTypes", "capabilities", "credentialRef", "publishedAt"
  ])) throw new TypeError("Hosting provider manifest must be a plain object with supported fields.");
  if (typeof input.providerId !== "string" || !PROVIDERS.has(input.providerId) || !semver(input.version) ||
      !["draft", "active", "suspended", "retired"].includes(input.status)) throw new TypeError("Provider identity, version or status is invalid.");
  for (const [field, values, allowlist, max] of [
    ["regions", input.regions, null, 100],
    ["resourceTypes", input.resourceTypes, RESOURCES, 10],
    ["capabilities", input.capabilities, CAPABILITIES, 22]
  ] as const) {
    if (!safeDenseArray(values) || values.length < 1 || values.length > max ||
        values.some((value: unknown) => typeof value !== "string" || !/^[a-z0-9][a-z0-9-]{0,31}$/.test(value) ||
          (allowlist !== null && !allowlist.has(value))) ||
        new Set(values).size !== values.length) throw new TypeError("Provider " + field + " must be bounded, unique and supported.");
  }
  if (!safeCredentialRef(input.credentialRef)) throw new TypeError("Provider credential must be a vault/secret reference, not a raw value.");
  if (!instant(input.publishedAt)) throw new TypeError("Provider publication timestamp is invalid.");
  return Object.freeze({
    schemaVersion: 1,
    providerId: input.providerId,
    version: input.version,
    status: input.status,
    regions: Object.freeze([...input.regions]),
    resourceTypes: Object.freeze([...input.resourceTypes]),
    capabilities: Object.freeze([...input.capabilities]),
    credentialRef: input.credentialRef,
    publishedAt: new Date(input.publishedAt).toISOString()
  });
}

/** Deterministic hosting-plan gate. It never calls a provider or provisions infrastructure. */
export function evaluateHostingProvisioningPlan(providerInput: unknown, plan: unknown, context: unknown) {
  if (!record(providerInput) || providerInput.schemaVersion !== 1) throw new TypeError("A validated provider manifest is required.");
  const provider = createHostingProviderManifest(Object.fromEntries(Object.entries(providerInput).filter(([key]) => key !== "schemaVersion")));
  if (!record(plan) || !exactKeys(plan, [
    "planId", "revision", "tenantId", "environment", "resourceType", "region", "capability",
    "artifactSha256", "configRevision", "status", "createdBy", "approvedBy", "executedBy",
    "approvedAt", "estimatedMonthlyCostUsd", "monthlyBudgetUsd", "dataClassification",
    "backupEnabled", "recoveryPointHours", "networkIsolation", "demoDataEnabled", "idempotencyKey"
  ])) throw new TypeError("Hosting plan contains unsupported fields.");
  if (!record(context) || !exactKeys(context, ["tenantId", "asOf"])) throw new TypeError("Trusted hosting context is required.");
  const tenantValid = (value: unknown) => value === null || (typeof value === "string" && ID.test(value));
  if (!ID.test(plan.planId) || !Number.isSafeInteger(plan.revision) || plan.revision < 1 ||
      !tenantValid(plan.tenantId) || !tenantValid(context.tenantId) ||
      !ENVIRONMENTS.has(plan.environment) || !RESOURCES.has(plan.resourceType) ||
      typeof plan.region !== "string" || !/^[a-z0-9][a-z0-9-]{0,31}$/.test(plan.region) ||
      !CAPABILITIES.has(plan.capability) || !SHA256.test(plan.artifactSha256) ||
      !Number.isSafeInteger(plan.configRevision) || plan.configRevision < 1 ||
      !["draft", "approved"].includes(plan.status) ||
      !ID.test(plan.createdBy) || !ID.test(plan.approvedBy) || !ID.test(plan.executedBy) ||
      !instant(plan.approvedAt) || !instant(context.asOf) ||
      typeof plan.estimatedMonthlyCostUsd !== "number" || !Number.isFinite(plan.estimatedMonthlyCostUsd) || plan.estimatedMonthlyCostUsd < 0 ||
      typeof plan.monthlyBudgetUsd !== "number" || !Number.isFinite(plan.monthlyBudgetUsd) || plan.monthlyBudgetUsd <= 0 ||
      !CLASSIFICATIONS.has(plan.dataClassification) ||
      typeof plan.backupEnabled !== "boolean" ||
      !Number.isSafeInteger(plan.recoveryPointHours) || plan.recoveryPointHours < 0 || plan.recoveryPointHours > 168 ||
      typeof plan.networkIsolation !== "boolean" || typeof plan.demoDataEnabled !== "boolean" ||
      typeof plan.idempotencyKey !== "string" || !/^[A-Za-z0-9_-]{16,128}$/.test(plan.idempotencyKey)) {
    return invalid("INVALID_HOSTING_PLAN");
  }
  if (provider.status !== "active") return invalid("PROVIDER_SUSPENDED");
  if (plan.tenantId !== context.tenantId) return invalid("TENANT_SCOPE_MISMATCH");
  if (!provider.regions.includes(plan.region)) return invalid("REGION_UNSUPPORTED");
  if (!provider.resourceTypes.includes(plan.resourceType)) return invalid("RESOURCE_UNSUPPORTED");
  if (!provider.capabilities.includes(plan.capability)) return invalid("CAPABILITY_UNSUPPORTED");
  if (plan.status !== "approved") return invalid("PLAN_NOT_APPROVED");
  if (plan.estimatedMonthlyCostUsd > plan.monthlyBudgetUsd) return invalid("COST_BUDGET_EXCEEDED");
  if (plan.environment === "production") {
    const approvedAt = Date.parse(plan.approvedAt), now = Date.parse(context.asOf);
    if (plan.createdBy === plan.approvedBy || plan.approvedBy === plan.executedBy) return invalid("APPROVAL_NOT_INDEPENDENT");
    if (approvedAt > now || now - approvedAt > 15 * 60 * 1000) return invalid("APPROVAL_EXPIRED");
    if (!plan.networkIsolation) return invalid("NETWORK_ISOLATION_REQUIRED");
    if (!plan.backupEnabled || plan.recoveryPointHours < 1) return invalid("BACKUP_POLICY_REQUIRED");
    if (plan.dataClassification === "restricted" && plan.recoveryPointHours > 24) return invalid("RECOVERY_OBJECTIVE_TOO_WEAK");
    if (plan.demoDataEnabled) return invalid("PRODUCTION_DEMO_DATA_FORBIDDEN");
  }
  return Object.freeze({
    allowed: true as const,
    reason: "HOSTING_PLAN_POLICY_VERIFIED" as const,
    planId: plan.planId,
    revision: plan.revision,
    providerId: provider.providerId,
    environment: plan.environment,
    resourceType: plan.resourceType,
    region: plan.region,
    estimatedMonthlyCostUsd: plan.estimatedMonthlyCostUsd,
    budgetRemainingUsd: plan.monthlyBudgetUsd - plan.estimatedMonthlyCostUsd,
    credentialConfigured: true,
    idempotencyKey: plan.idempotencyKey
  });
}
