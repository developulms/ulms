export type FeatureFlagScope = "platform" | "tenant";
export type FeatureFlagEnvironment = "development" | "test" | "staging" | "production";

export interface FeatureFlagRule {
  readonly key: string;
  readonly scope: FeatureFlagScope;
  readonly enabled: boolean;
  readonly environment: FeatureFlagEnvironment;
  readonly tenantId?: string;
  readonly rolloutPercentage: number;
  readonly version: number;
}

const KEY_PATTERN = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;
const TENANT_ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_-]{1,127}$/;
const ENVIRONMENTS = new Set<FeatureFlagEnvironment>(["development", "test", "staging", "production"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/** Validate an explicit flag rule. Evaluation must additionally use trusted tenant context and authorization. */
export function normalizeFeatureFlagRule(input: unknown): FeatureFlagRule {
  if (!isRecord(input)) throw new Error("Feature flag rule must be an object.");
  const allowed = new Set(["key", "scope", "enabled", "environment", "tenantId", "rolloutPercentage", "version"]);
  for (const property of Object.keys(input)) {
    if (!allowed.has(property)) throw new Error("Unsupported feature flag property: " + property);
  }

  const { key, scope, enabled, environment, tenantId, rolloutPercentage, version } = input;
  if (typeof key !== "string" || !KEY_PATTERN.test(key)) {
    throw new Error("Feature flag key must be a lowercase namespaced identifier.");
  }
  if (scope !== "platform" && scope !== "tenant") throw new Error("Feature flag scope must be platform or tenant.");
  if (typeof enabled !== "boolean") throw new Error("Feature flag enabled must be boolean.");
  if (typeof environment !== "string" || !ENVIRONMENTS.has(environment as FeatureFlagEnvironment)) {
    throw new Error("Feature flag environment is unsupported.");
  }
  if (scope === "tenant") {
    if (typeof tenantId !== "string" || !TENANT_ID_PATTERN.test(tenantId)) {
      throw new Error("Tenant-scoped flags require a valid tenant identifier.");
    }
  } else if (tenantId !== undefined) {
    throw new Error("Platform-scoped flags must not contain a tenant identifier.");
  }
  if (typeof rolloutPercentage !== "number" || !Number.isFinite(rolloutPercentage) ||
      rolloutPercentage < 0 || rolloutPercentage > 100) {
    throw new Error("Rollout percentage must be between 0 and 100.");
  }
  if (typeof version !== "number" || !Number.isSafeInteger(version) || version < 1) {
    throw new Error("Feature flag version must be a positive safe integer.");
  }

  const result: FeatureFlagRule = {
    key, scope, enabled, environment: environment as FeatureFlagEnvironment,
    rolloutPercentage, version,
    ...(scope === "tenant" ? { tenantId: tenantId as string } : {})
  };
  return Object.freeze(result);
}

/** Deterministic cohort bucketing; caller must pass a stable, opaque subject identifier. */
export function featureFlagCohort(key: string, subjectId: string): number {
  if (!KEY_PATTERN.test(key)) throw new Error("Feature flag key is invalid.");
  if (typeof subjectId !== "string" || subjectId.length < 1 || subjectId.length > 256) {
    throw new Error("Feature flag subject identifier is invalid.");
  }
  let hash = 2166136261;
  const input = key + ":" + subjectId;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % 100;
}

/** Pure evaluation only; tenant context must be resolved by trusted middleware, never caller-selected. */
export function evaluateFeatureFlag(rule: FeatureFlagRule, context: {
  readonly environment: FeatureFlagEnvironment;
  readonly tenantId?: string;
  readonly subjectId: string;
}): boolean {
  if (!context || typeof context !== "object") throw new Error("Feature flag evaluation context is required.");
  const cohort = featureFlagCohort(rule.key, context.subjectId);
  if (context.environment !== rule.environment) return false;
  if (rule.scope === "tenant" && context.tenantId !== rule.tenantId) return false;
  if (rule.scope === "platform" && context.tenantId !== undefined && context.tenantId.length === 0) return false;
  if (!rule.enabled || rule.rolloutPercentage <= 0) return false;
  if (rule.rolloutPercentage >= 100) return true;
  return cohort < rule.rolloutPercentage;
}
