/**
 * Trusted identity contract. Authentication infrastructure must populate
 * request.user only after validating a signed credential/session.
 * Never construct this object from request headers or body fields.
 */
export interface UlmsAuthenticatedPrincipal {
  readonly subjectId: string;
  readonly tenantIds: readonly string[];
  readonly activeTenantId?: string;
  readonly roles?: readonly string[];
  readonly permissions?: readonly string[];
  readonly mfaVerified?: boolean;
  readonly attributes?: Readonly<Record<string, string | number | boolean | null>>;
}

export interface UlmsTenantRequest {
  readonly headers: Record<string, string | string[] | undefined>;
  user?: UlmsAuthenticatedPrincipal;
  ulmsTenantId?: string;
}

export interface UlmsTenantContextValue {
  readonly tenantId: string;
  readonly subjectId: string;
  readonly principal?: UlmsAuthenticatedPrincipal;
}
