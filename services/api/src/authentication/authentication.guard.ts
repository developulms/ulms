import {
  BadRequestException,
  ForbiddenException,
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  Inject
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { IS_PUBLIC_ROUTE } from "../common/http/public.decorator";
import { UlmsAuthenticatedPrincipal, UlmsTenantRequest } from "../tenancy/tenant.types";
import { TRUSTED_CREDENTIAL_RESOLVER, TrustedCredentialResolver } from "./credential-resolver";
import { REQUIRE_MFA } from "./require-mfa.decorator";

const MAX_IDENTIFIER_LENGTH = 128;
const MAX_TENANTS = 100;
const MAX_ENTITLEMENTS = 500;
const MAX_ATTRIBUTES = 100;
const BLOCKED_ATTRIBUTE_KEYS = new Set(["__proto__", "prototype", "constructor"]);
const PRINCIPAL_KEYS = new Set([
  "subjectId", "tenantIds", "activeTenantId", "roles", "permissions", "mfaVerified", "authenticationContext", "attributes", "tokenId", "tokenExpiresAt"
]);

function ownDataValue(value: unknown, key: string): unknown {
  if (!value || typeof value !== "object") return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor && Object.prototype.hasOwnProperty.call(descriptor, "value")
    ? descriptor.value
    : undefined;
}

function isIdentifier(value: unknown): value is string {
  return typeof value === "string" &&
    value.length > 0 &&
    value.length <= MAX_IDENTIFIER_LENGTH &&
    value === value.trim();
}

function snapshotIdentifierList(
  value: unknown,
  maximum: number,
  required: boolean
): readonly string[] | undefined | null {
  if (value === undefined && !required) return undefined;
  if (
    !Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Array.prototype ||
    (required && value.length === 0) ||
    value.length > maximum
  ) return null;

  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1 || keys.some((key) => typeof key !== "string")) return null;

  const result: string[] = [];
  const seen = new Set<string>();
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || descriptor.enumerable !== true ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value")) return null;
    const item: unknown = descriptor.value;
    if (!isIdentifier(item) || seen.has(item)) return null;
    seen.add(item);
    result.push(item);
  }
  return Object.freeze(result);
}

function snapshotAttributes(value: unknown): UlmsAuthenticatedPrincipal["attributes"] | null {
  if (value === undefined) return undefined;
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return null;

  const keys = Reflect.ownKeys(value);
  if (keys.length > MAX_ATTRIBUTES || keys.some((key) => typeof key !== "string")) return null;
  const result: Record<string, string | number | boolean | null> = Object.create(null);
  for (const key of keys as string[]) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || descriptor.enumerable !== true ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        !key || key.length > MAX_IDENTIFIER_LENGTH || BLOCKED_ATTRIBUTE_KEYS.has(key)) return null;
    const item: unknown = descriptor.value;
    if (
      !(item === null || typeof item === "boolean" ||
        (typeof item === "string" && item.length <= 1024) ||
        (typeof item === "number" && Number.isFinite(item)))
    ) return null;
    result[key] = item;
  }
  return Object.freeze(result);
}

function snapshotAuthenticationContext(value: unknown): UlmsAuthenticatedPrincipal["authenticationContext"] | null {
  if (value === undefined) return undefined;
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return null;
  const keys = Reflect.ownKeys(value);
  if (keys.some((key) => typeof key !== "string" || !["acr", "amr", "authTime"].includes(key))) return null;
  for (const key of keys as string[]) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || descriptor.enumerable !== true ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value")) return null;
  }
  const acr = ownDataValue(value, "acr");
  const amr = snapshotIdentifierList(ownDataValue(value, "amr"), 20, false);
  const authTime = ownDataValue(value, "authTime");
  if ((acr !== undefined && (typeof acr !== "string" || acr.length === 0 || acr.length > 256 || acr !== acr.trim())) ||
      amr === null ||
      (authTime !== undefined && (typeof authTime !== "number" || !Number.isSafeInteger(authTime) || authTime < 0))) return null;
  return Object.freeze({
    ...(acr === undefined ? {} : { acr }),
    ...(amr === undefined ? {} : { amr }),
    ...(authTime === undefined ? {} : { authTime })
  });
}

function snapshotTrustedPrincipal(value: unknown): UlmsAuthenticatedPrincipal | null {
  if (!value || typeof value !== "object") return null;
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return null;

  const keys = Reflect.ownKeys(value);
  if (keys.some((key) => typeof key !== "string" || !PRINCIPAL_KEYS.has(key))) return null;
  for (const key of keys as string[]) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || descriptor.enumerable !== true ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value")) return null;
  }

  const subjectId = ownDataValue(value, "subjectId");
  const tenantIds = snapshotIdentifierList(ownDataValue(value, "tenantIds"), MAX_TENANTS, true);
  const activeTenantId = ownDataValue(value, "activeTenantId");
  const roles = snapshotIdentifierList(ownDataValue(value, "roles"), MAX_ENTITLEMENTS, false);
  const permissions = snapshotIdentifierList(ownDataValue(value, "permissions"), MAX_ENTITLEMENTS, false);
  const mfaVerified = ownDataValue(value, "mfaVerified");
  const authenticationContext = snapshotAuthenticationContext(ownDataValue(value, "authenticationContext"));
  const attributes = snapshotAttributes(ownDataValue(value, "attributes"));
  const tokenId = ownDataValue(value, "tokenId");
  const tokenExpiresAt = ownDataValue(value, "tokenExpiresAt");

  if (
    !isIdentifier(subjectId) ||
    !tenantIds ||
    (activeTenantId !== undefined &&
      (!isIdentifier(activeTenantId) || !tenantIds.includes(activeTenantId))) ||
    roles === null ||
    permissions === null ||
    (mfaVerified !== undefined && typeof mfaVerified !== "boolean") ||
    authenticationContext === null ||
    attributes === null ||
    (tokenId !== undefined && !isIdentifier(tokenId)) ||
    (tokenExpiresAt !== undefined && (typeof tokenExpiresAt !== "number" || !Number.isSafeInteger(tokenExpiresAt) || tokenExpiresAt <= 0)) ||
    ((tokenId === undefined) !== (tokenExpiresAt === undefined))
  ) return null;

  return Object.freeze({
    subjectId,
    tenantIds,
    ...(activeTenantId === undefined ? {} : { activeTenantId }),
    ...(roles === undefined ? {} : { roles }),
    ...(permissions === undefined ? {} : { permissions }),
    ...(mfaVerified === undefined ? {} : { mfaVerified }),
    ...(authenticationContext === undefined ? {} : { authenticationContext }),
    ...(attributes === undefined ? {} : { attributes }),
    ...(tokenId === undefined ? {} : { tokenId }),
    ...(tokenExpiresAt === undefined ? {} : { tokenExpiresAt })
  });
}

@Injectable()
export class AuthenticationGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(TRUSTED_CREDENTIAL_RESOLVER) private readonly credentialResolver: TrustedCredentialResolver
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_ROUTE, [
      context.getHandler(),
      context.getClass()
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<UlmsTenantRequest>();
    const authorization = request.headers.authorization;
    if (Array.isArray(authorization)) {
      throw new BadRequestException("Authorization header must be supplied at most once.");
    }
    if (!authorization) throw new UnauthorizedException("A bearer credential is required.");
    if (authorization.length > 8192) throw new BadRequestException("Authorization credential is too large.");

    const match = /^Bearer ([A-Za-z0-9._~+/-]+=*)$/.exec(authorization.trim());
    if (!match) throw new UnauthorizedException("A valid bearer credential is required.");

    // The header is only a tenant-selection hint. The trusted identity
    // directory must verify active membership before returning that tenant's
    // roles and permissions; the tenant guard independently authorizes it.
    const tenantHeader = request.headers["x-tenant-id"];
    const tenantHint = typeof tenantHeader === "string" ? tenantHeader : undefined;
    const resolvedPrincipal = await this.credentialResolver.resolve(match[1], tenantHint);
    const principal = snapshotTrustedPrincipal(resolvedPrincipal);
    if (!principal) {
      throw new UnauthorizedException("The credential could not be authenticated.");
    }

    const requiresMfa = this.reflector.getAllAndOverride<boolean>(REQUIRE_MFA, [
      context.getHandler(),
      context.getClass()
    ]);
    if (requiresMfa === true && principal.mfaVerified !== true) {
      throw new ForbiddenException("Recent multi-factor authentication is required for this operation.");
    }

    request.user = principal;
    return true;
  }
}
