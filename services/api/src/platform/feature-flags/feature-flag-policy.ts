import { createHash } from "node:crypto";

export type FeatureFlagScope = "platform" | "tenant";
export type FeatureFlagEnvironment = "development" | "preview" | "production";

export interface FeatureFlagDefinition {
  readonly key: string;
  readonly scope: FeatureFlagScope;
  readonly tenantId: string | null;
  readonly enabled: boolean;
  readonly rolloutBasisPoints: number;
  readonly environments: readonly FeatureFlagEnvironment[];
  readonly startsAt?: string;
  readonly endsAt?: string;
  readonly revision: number;
}

export interface FeatureFlagEvaluationContext {
  /** Tenant and subject identifiers must come from verified request context. */
  readonly tenantId: string;
  readonly subjectId: string;
  readonly environment: FeatureFlagEnvironment;
  readonly now: Date;
}

export interface FeatureFlagEvaluation {
  readonly key: string;
  readonly enabled: boolean;
  readonly reason:
    | "enabled"
    | "disabled"
    | "scope-mismatch"
    | "environment-mismatch"
    | "not-started"
    | "expired"
    | "outside-rollout";
  readonly revision: number;
}

const KEY = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)*$/;
const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const ENVIRONMENTS = new Set<FeatureFlagEnvironment>(["development", "preview", "production"]);

function validDate(value: string | undefined, field: string): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string") throw new Error(field + " must be a canonical ISO timestamp.");
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString() !== value) {
    throw new Error(field + " must be a canonical ISO timestamp.");
  }
  return parsed.getTime();
}

export function validateFeatureFlagDefinition(input: FeatureFlagDefinition): void {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Feature flag definition must be an object.");
  const keys = Object.keys(input).sort();
  const allowed = ["enabled", "endsAt", "environments", "key", "revision", "rolloutBasisPoints", "scope", "startsAt", "tenantId"].sort();
  if (keys.some(key => !allowed.includes(key)) || keys.some(key => !Object.prototype.hasOwnProperty.call(input, key))) {
    throw new Error("Feature flag definition contains unsupported properties.");
  }
  if (typeof input.key !== "string" || !KEY.test(input.key)) throw new Error("Feature flag key is invalid.");
  if (input.scope !== "platform" && input.scope !== "tenant") throw new Error("Feature flag scope is invalid.");
  if (input.scope === "platform" && input.tenantId !== null) throw new Error("Platform flags must not carry a tenant identifier.");
  if (input.scope === "tenant" && (typeof input.tenantId !== "string" || !ID.test(input.tenantId))) {
    throw new Error("Tenant flags require a valid tenant identifier.");
  }
  if (typeof input.enabled !== "boolean") throw new Error("Feature flag enabled must be boolean.");
  if (!Number.isInteger(input.rolloutBasisPoints) || input.rolloutBasisPoints < 0 || input.rolloutBasisPoints > 10000) {
    throw new Error("rolloutBasisPoints must be an integer from 0 to 10000.");
  }
  if (!Array.isArray(input.environments) || input.environments.length === 0 ||
      input.environments.some(value => !ENVIRONMENTS.has(value)) ||
      new Set(input.environments).size !== input.environments.length) {
    throw new Error("Feature flag environments must be a non-empty unique list of supported environments.");
  }
  if (!Number.isSafeInteger(input.revision) || input.revision < 1) throw new Error("Feature flag revision must be a positive integer.");
  const startsAt = validDate(input.startsAt, "startsAt");
  const endsAt = validDate(input.endsAt, "endsAt");
  if (startsAt !== undefined && endsAt !== undefined && startsAt >= endsAt) {
    throw new Error("Feature flag startsAt must be earlier than endsAt.");
  }
}

function rolloutBucket(key: string, tenantId: string, subjectId: string): number {
  const digest = createHash("sha256").update(key + "\0" + tenantId + "\0" + subjectId).digest();
  return digest.readUInt32BE(0) % 10000;
}

export function evaluateFeatureFlag(
  definition: FeatureFlagDefinition,
  context: FeatureFlagEvaluationContext
): FeatureFlagEvaluation {
  validateFeatureFlagDefinition(definition);
  if (!context || typeof context !== "object" || !ID.test(context.tenantId) || !ID.test(context.subjectId) ||
      !ENVIRONMENTS.has(context.environment) || !(context.now instanceof Date) || !Number.isFinite(context.now.getTime())) {
    throw new Error("Feature flag evaluation requires verified tenant, subject, environment and valid time context.");
  }
  const result = (enabled: boolean, reason: FeatureFlagEvaluation["reason"]): FeatureFlagEvaluation =>
    ({ key: definition.key, enabled, reason, revision: definition.revision });

  if (definition.scope === "tenant" && definition.tenantId !== context.tenantId) return result(false, "scope-mismatch");
  if (!definition.enabled || definition.rolloutBasisPoints === 0) return result(false, "disabled");
  if (!definition.environments.includes(context.environment)) return result(false, "environment-mismatch");
  const now = context.now.getTime();
  const startsAt = definition.startsAt ? Date.parse(definition.startsAt) : undefined;
  const endsAt = definition.endsAt ? Date.parse(definition.endsAt) : undefined;
  if (startsAt !== undefined && now < startsAt) return result(false, "not-started");
  if (endsAt !== undefined && now >= endsAt) return result(false, "expired");
  if (definition.rolloutBasisPoints < 10000 &&
      rolloutBucket(definition.key, context.tenantId, context.subjectId) >= definition.rolloutBasisPoints) {
    return result(false, "outside-rollout");
  }
  return result(true, "enabled");
}
