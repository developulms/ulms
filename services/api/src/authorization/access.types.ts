import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";

export type AccessAttributeValue = string | number | boolean | null | readonly string[];

export interface AccessResource {
  readonly type: string;
  readonly id?: string;
  readonly tenantId: string;
  readonly ownerId?: string;
  readonly attributes?: Readonly<Record<string, AccessAttributeValue>>;
}

export interface AccessEnvironment {
  readonly mfaVerified?: boolean;
  readonly ipAddress?: string;
  readonly occurredAt?: Date;
}

export type AccessConditionOperator = "equals" | "equalsPath" | "notEquals" | "in" | "contains" | "exists";

export interface AccessCondition {
  readonly path: string;
  readonly operator: AccessConditionOperator;
  readonly value?: unknown;
  readonly otherPath?: string;
}

export interface AccessPolicy {
  readonly requiredPermissions?: readonly string[];
  readonly anyRoles?: readonly string[];
  readonly requireMfa?: boolean;
  readonly conditions?: readonly AccessCondition[];
}

export interface AccessEvaluationContext {
  readonly subject: UlmsAuthenticatedPrincipal;
  readonly resource: AccessResource;
  readonly action: string;
  readonly environment: AccessEnvironment;
}
