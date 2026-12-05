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

function isSafeIdentifierList(value: unknown, maximum: number, required: boolean): value is readonly string[] {
  if (value === undefined && !required) return true;
  if (
    !Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Array.prototype ||
    (required && value.length === 0) ||
    value.length > maximum
  ) return false;

  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1 || keys.some((key) => typeof key !== "string")) return false;

  const seen = new Set<string>();
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || descriptor.enumerable !== true ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value")) return false;
    const item: unknown = descriptor.value;
    if (!isIdentifier(item) || seen.has(item)) return false;
    seen.add(item);
  }
  return true;
}

function isTrustedPrincipal(value: unknown): value is UlmsAuthenticatedPrincipal {
  if (!value || typeof value !== "object" ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null) ||
      Reflect.ownKeys(value).some((key) => typeof key !== "string")) return false;

  const subjectId = ownDataValue(value, "subjectId");
  const tenantIds = ownDataValue(value, "tenantIds");
  const activeTenantId = ownDataValue(value, "activeTenantId");
  const roles = ownDataValue(value, "roles");
  const permissions = ownDataValue(value, "permissions");
  const mfaVerified = ownDataValue(value, "mfaVerified");

  return isIdentifier(subjectId) &&
    isSafeIdentifierList(tenantIds, MAX_TENANTS, true) &&
    (activeTenantId === undefined ||
      (isIdentifier(activeTenantId) && tenantIds.includes(activeTenantId))) &&
    isSafeIdentifierList(roles, MAX_ENTITLEMENTS, false) &&
    isSafeIdentifierList(permissions, MAX_ENTITLEMENTS, false) &&
    (mfaVerified === undefined || typeof mfaVerified === "boolean");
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

    const principal = await this.credentialResolver.resolve(match[1]);
    // Inspect only own data descriptors. Do not invoke getters or trust
    // Array iteration methods supplied by a resolver-returned object.
    if (!isTrustedPrincipal(principal)) {
      throw new UnauthorizedException("The credential could not be authenticated.");
    }

    request.user = principal;
    return true;
  }
}
