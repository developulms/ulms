import { ForbiddenException, Injectable } from "@nestjs/common";
import { types as utilTypes } from "node:util";
import { TenantContextService } from "../tenancy/tenant-context.service";
import {
  AccessCondition,
  AccessEvaluationContext,
  AccessPolicy
} from "./access.types";

const BLOCKED_PATH_SEGMENTS = new Set(["__proto__", "prototype", "constructor"]);
const MAX_CONDITION_ARRAY_VALUES = 1_000;
const MAX_ENTITLEMENT_VALUES = 500;
const MAX_IDENTIFIER_LENGTH = 128;

function safeArrayValues(value: unknown): readonly unknown[] | undefined {
  if (
    utilTypes.isProxy(value) ||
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

function safeIdentifierList(value: unknown, optional = false): readonly string[] | undefined {
  if (value === undefined && optional) return [];
  const values = safeArrayValues(value);
  if (!values || values.length > MAX_ENTITLEMENT_VALUES) return undefined;
  const seen = new Set<string>();
  for (const item of values) {
    if (
      typeof item !== "string" ||
      item.length === 0 ||
      item.length > MAX_IDENTIFIER_LENGTH ||
      item !== item.trim() ||
      seen.has(item)
    ) return undefined;
    seen.add(item);
  }
  return values as readonly string[];
}

function ownDataProperty(value: unknown, key: string): unknown {
  if (!value || typeof value !== "object" || utilTypes.isProxy(value)) return undefined;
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
    if (!value || typeof value !== "object" || utilTypes.isProxy(value)) return undefined;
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
    const trustedSubjectId = ownDataProperty(trustedSubject, "subjectId");
    const tenantIds = safeIdentifierList(ownDataProperty(trustedSubject, "tenantIds"));
    const permissions = safeIdentifierList(ownDataProperty(trustedSubject, "permissions"), true);
    const roles = safeIdentifierList(ownDataProperty(trustedSubject, "roles"), true);

    // Re-validate principal claims at the decision boundary. A context
    // producer must not smuggle mutable, accessor-backed or non-native
    // entitlement arrays into authorization policy evaluation.
    if (
      !trustedSubject ||
      typeof trustedSubjectId !== "string" ||
      trustedSubjectId !== tenant.subjectId ||
      ownDataProperty(subject, "subjectId") !== tenant.subjectId ||
      !tenantIds ||
      !tenantIds.includes(tenant.tenantId) ||
      !permissions ||
      !roles
    ) {
      throw new ForbiddenException("A trusted principal authorized in the active tenant context is required.");
    }
    if (ownDataProperty(resource, "tenantId") !== tenant.tenantId) {
      throw new ForbiddenException("The resource is outside the active tenant.");
    }

    if ((policy.requiredPermissions ?? []).some((permission) => !permissions.includes(permission))) {
      throw new ForbiddenException("The subject lacks a required permission.");
    }

    if (policy.anyRoles?.length && !policy.anyRoles.some((role) => roles.includes(role))) {
      throw new ForbiddenException("The subject does not hold an allowed role.");
    }

    if (policy.requireMfa && ownDataProperty(trustedSubject, "mfaVerified") !== true) {
      throw new ForbiddenException("This action requires a verified MFA session.");
    }

    const context: AccessEvaluationContext = { subject: trustedSubject, resource, action, environment };
    if ((policy.conditions ?? []).some((condition) => !evaluateCondition(context, condition))) {
      throw new ForbiddenException("The subject does not satisfy the resource access policy.");
    }
  }
}
