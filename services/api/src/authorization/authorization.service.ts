import { ForbiddenException, Injectable } from "@nestjs/common";
import { TenantContextService } from "../tenancy/tenant-context.service";
import {
  AccessCondition,
  AccessEvaluationContext,
  AccessPolicy
} from "./access.types";

const BLOCKED_PATH_SEGMENTS = new Set(["__proto__", "prototype", "constructor"]);

function resolvePath(context: AccessEvaluationContext, path: string): unknown {
  const segments = path.split(".");
  if (
    segments.length < 2 ||
    !["subject", "resource", "environment"].includes(segments[0]) ||
    segments.some((segment) => !segment || BLOCKED_PATH_SEGMENTS.has(segment))
  ) {
    throw new Error("Access policy contains an invalid attribute path.");
  }

  let value: unknown = context;
  for (const segment of segments) {
    if (!value || typeof value !== "object" || !Object.prototype.hasOwnProperty.call(value, segment)) {
      return undefined;
    }
    value = (value as Record<string, unknown>)[segment];
  }
  return value;
}

function evaluateCondition(context: AccessEvaluationContext, condition: AccessCondition): boolean {
  const actual = resolvePath(context, condition.path);
  switch (condition.operator) {
    case "exists":
      return condition.value === false ? actual === undefined : actual !== undefined;
    case "equals":
      return Object.is(actual, condition.value);
    case "equalsPath": {
      if (typeof condition.otherPath !== "string" || actual === undefined) return false;
      const other = resolvePath(context, condition.otherPath);
      return other !== undefined && Object.is(actual, other);
    }
    case "notEquals":
      return actual !== undefined && !Object.is(actual, condition.value);
    case "in":
      return Array.isArray(condition.value) && condition.value.some((candidate) => Object.is(candidate, actual));
    case "contains":
      return Array.isArray(actual) && actual.some((candidate) => Object.is(candidate, condition.value));
    default:
      return false;
  }
}

@Injectable()
export class AuthorizationService {
  constructor(private readonly tenantContext: TenantContextService) {}

  assertCurrentAllowed(
    resource: AccessEvaluationContext["resource"],
    action: string,
    policy: AccessPolicy,
    environment: AccessEvaluationContext["environment"] = {}
  ): void {
    const principal = this.tenantContext.require().principal;
    if (!principal) {
      throw new ForbiddenException("A trusted authenticated principal is required for authorization.");
    }
    this.assertAllowed(principal, resource, action, policy, environment);
  }

  assertAllowed(
    subject: AccessEvaluationContext["subject"],
    resource: AccessEvaluationContext["resource"],
    action: string,
    policy: AccessPolicy,
    environment: AccessEvaluationContext["environment"] = {}
  ): void {
    const tenant = this.tenantContext.require();

    if (subject.subjectId !== tenant.subjectId || !subject.tenantIds.includes(tenant.tenantId)) {
      throw new ForbiddenException("The subject is not authorized in the active tenant context.");
    }
    if (resource.tenantId !== tenant.tenantId) {
      throw new ForbiddenException("The resource is outside the active tenant.");
    }

    const permissions = subject.permissions ?? [];
    if ((policy.requiredPermissions ?? []).some((permission) => !permissions.includes(permission))) {
      throw new ForbiddenException("The subject lacks a required permission.");
    }

    if (policy.anyRoles?.length && !policy.anyRoles.some((role) => (subject.roles ?? []).includes(role))) {
      throw new ForbiddenException("The subject does not hold an allowed role.");
    }

    if (policy.requireMfa && subject.mfaVerified !== true) {
      throw new ForbiddenException("This action requires a verified MFA session.");
    }

    const context: AccessEvaluationContext = { subject, resource, action, environment };
    if ((policy.conditions ?? []).some((condition) => !evaluateCondition(context, condition))) {
      throw new ForbiddenException("The subject does not satisfy the resource access policy.");
    }
  }
}
