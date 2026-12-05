import { ForbiddenException, Injectable } from "@nestjs/common";
import { TenantContextService } from "../tenancy/tenant-context.service";
import {
  AccessCondition,
  AccessEvaluationContext,
  AccessPolicy
} from "./access.types";

const BLOCKED_PATH_SEGMENTS = new Set(["__proto__", "prototype", "constructor"]);
const MAX_CONDITION_ARRAY_VALUES = 1_000;

function safeArrayValues(value: unknown): readonly unknown[] | undefined {
  if (
    !Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Array.prototype ||
    value.length > MAX_CONDITION_ARRAY_VALUES
  ) return undefined;
  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1) return undefined;

  const result: unknown[] = [];
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || descriptor.enumerable !== true ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
      return undefined;
    }
    result.push(descriptor.value);
  }
  return result;
}

function ownDataProperty(value: unknown, key: string): unknown {
  if (!value || typeof value !== "object") return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")
    ? descriptor.value
    : undefined;
}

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
    if (!value || typeof value !== "object") return undefined;
    // Attribute evaluation must be observational: never execute getters on
    // resource or environment objects supplied by domain/application code.
    const descriptor = Object.getOwnPropertyDescriptor(value, segment);
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
      return undefined;
    }
    value = descriptor.value;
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
    case "in": {
      const candidates = safeArrayValues(condition.value);
      return candidates !== undefined && candidates.some((candidate) => Object.is(candidate, actual));
    }
    case "contains": {
      const candidates = safeArrayValues(actual);
      return candidates !== undefined && candidates.some((candidate) => Object.is(candidate, condition.value));
    }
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
    const trustedSubject = tenant.principal;

    // The caller-supplied subject is only an identity selector. Its roles,
    // permissions and attributes are never authoritative: policy evaluation
    // must use the principal established by the trusted authentication or
    // verified-job boundary in the current tenant context.
    if (
      !trustedSubject ||
      ownDataProperty(subject, "subjectId") !== tenant.subjectId ||
      trustedSubject.subjectId !== tenant.subjectId ||
      !trustedSubject.tenantIds.includes(tenant.tenantId)
    ) {
      throw new ForbiddenException("A trusted principal authorized in the active tenant context is required.");
    }
    if (ownDataProperty(resource, "tenantId") !== tenant.tenantId) {
      throw new ForbiddenException("The resource is outside the active tenant.");
    }

    const permissions = trustedSubject.permissions ?? [];
    if ((policy.requiredPermissions ?? []).some((permission) => !permissions.includes(permission))) {
      throw new ForbiddenException("The subject lacks a required permission.");
    }

    if (policy.anyRoles?.length && !policy.anyRoles.some((role) => (trustedSubject.roles ?? []).includes(role))) {
      throw new ForbiddenException("The subject does not hold an allowed role.");
    }

    if (policy.requireMfa && trustedSubject.mfaVerified !== true) {
      throw new ForbiddenException("This action requires a verified MFA session.");
    }

    const context: AccessEvaluationContext = { subject: trustedSubject, resource, action, environment };
    if ((policy.conditions ?? []).some((condition) => !evaluateCondition(context, condition))) {
      throw new ForbiddenException("The subject does not satisfy the resource access policy.");
    }
  }
}
