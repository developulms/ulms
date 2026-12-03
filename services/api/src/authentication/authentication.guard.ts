import {
  BadRequestException,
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

const MAX_IDENTIFIER_LENGTH = 128;
const MAX_TENANTS = 100;
const MAX_ENTITLEMENTS = 500;
const MAX_ATTRIBUTES = 100;
const BLOCKED_ATTRIBUTE_KEYS = new Set(["__proto__", "prototype", "constructor"]);

function isBoundedIdentifier(value: unknown): value is string {
  return typeof value === "string" &&
    value.length > 0 &&
    value.length <= MAX_IDENTIFIER_LENGTH &&
    value === value.trim();
}

function immutableStringList(value: unknown, required: boolean): readonly string[] | undefined {
  if (value === undefined && !required) return undefined;
  if (!Array.isArray(value) || (required && value.length === 0) || value.length > (required ? MAX_TENANTS : MAX_ENTITLEMENTS)) {
    throw new UnauthorizedException("The credential could not be authenticated.");
  }

  const entries: string[] = [];
  const seen = new Set<string>();
  for (const item of value as unknown[]) {
    if (!isBoundedIdentifier(item) || seen.has(item)) {
      throw new UnauthorizedException("The credential could not be authenticated.");
    }
    seen.add(item);
    entries.push(item);
  }
  return Object.freeze(entries);
}

function immutableAttributes(value: unknown): UlmsAuthenticatedPrincipal["attributes"] {
  if (value === undefined) return undefined;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new UnauthorizedException("The credential could not be authenticated.");
  }

  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new UnauthorizedException("The credential could not be authenticated.");
  }

  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > MAX_ATTRIBUTES) {
    throw new UnauthorizedException("The credential could not be authenticated.");
  }

  const attributes: Record<string, string | number | boolean | null> = Object.create(null);
  for (const [key, item] of entries) {
    if (
      !key ||
      key.length > MAX_IDENTIFIER_LENGTH ||
      BLOCKED_ATTRIBUTE_KEYS.has(key) ||
      !(item === null || typeof item === "string" || typeof item === "boolean" ||
        (typeof item === "number" && Number.isFinite(item))) ||
      (typeof item === "string" && item.length > 1024)
    ) {
      throw new UnauthorizedException("The credential could not be authenticated.");
    }
    attributes[key] = item;
  }
  return Object.freeze(attributes);
}

function immutablePrincipal(value: UlmsAuthenticatedPrincipal | null): UlmsAuthenticatedPrincipal {
  if (!value || typeof value !== "object" || !isBoundedIdentifier(value.subjectId)) {
    throw new UnauthorizedException("The credential could not be authenticated.");
  }

  const tenantIds = immutableStringList(value.tenantIds, true)!;
  if (value.activeTenantId !== undefined &&
      (!isBoundedIdentifier(value.activeTenantId) || !tenantIds.includes(value.activeTenantId))) {
    throw new UnauthorizedException("The credential could not be authenticated.");
  }
  if (value.mfaVerified !== undefined && typeof value.mfaVerified !== "boolean") {
    throw new UnauthorizedException("The credential could not be authenticated.");
  }

  return Object.freeze({
    subjectId: value.subjectId,
    tenantIds,
    ...(value.activeTenantId === undefined ? {} : { activeTenantId: value.activeTenantId }),
    ...(value.roles === undefined ? {} : { roles: immutableStringList(value.roles, false)! }),
    ...(value.permissions === undefined ? {} : { permissions: immutableStringList(value.permissions, false)! }),
    ...(value.mfaVerified === undefined ? {} : { mfaVerified: value.mfaVerified }),
    ...(value.attributes === undefined ? {} : { attributes: immutableAttributes(value.attributes)! })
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

    const resolved = await this.credentialResolver.resolve(match[1]);
    request.user = immutablePrincipal(resolved);
    return true;
  }
}
