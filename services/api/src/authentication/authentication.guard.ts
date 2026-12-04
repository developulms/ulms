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

function ownDataValue(value: object, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  if (!descriptor) return undefined;
  if (!Object.prototype.hasOwnProperty.call(descriptor, "value")) {
    throw new UnauthorizedException("The credential could not be authenticated.");
  }
  return descriptor.value;
}

function immutableStringList(value: unknown, required: boolean): readonly string[] | undefined {
  if (value === undefined && !required) return undefined;
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype ||
      (required && value.length === 0) || value.length > (required ? MAX_TENANTS : MAX_ENTITLEMENTS) ||
      Object.getOwnPropertySymbols(value).length > 0) {
    throw new UnauthorizedException("The credential could not be authenticated.");
  }

  const entries: string[] = [];
  const seen = new Set<string>();
  for (let index = 0; index < value.length; index += 1) {
    const key = String(index);
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value") ||
        descriptor.enumerable !== true) {
      throw new UnauthorizedException("The credential could not be authenticated.");
    }
    const item = descriptor.value;
    if (!isBoundedIdentifier(item) || seen.has(item)) {
      throw new UnauthorizedException("The credential could not be authenticated.");
    }
    seen.add(item);
    entries.push(item);
  }
  const ownKeys = Reflect.ownKeys(value);
  if (ownKeys.some((key) => typeof key !== "string" || (key !== "length" && !/^(0|[1-9]\d*)$/.test(key)) ||
      (typeof key === "string" && key !== "length" && Number(key) >= value.length))) {
    throw new UnauthorizedException("The credential could not be authenticated.");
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

  if (Object.getOwnPropertySymbols(value).length > 0) {
    throw new UnauthorizedException("The credential could not be authenticated.");
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const entries = Object.entries(descriptors);
  if (entries.length > MAX_ATTRIBUTES) {
    throw new UnauthorizedException("The credential could not be authenticated.");
  }

  const attributes: Record<string, string | number | boolean | null> = Object.create(null);
  for (const [key, descriptor] of entries) {
    if (!Object.prototype.hasOwnProperty.call(descriptor, "value") || descriptor.enumerable !== true) {
      throw new UnauthorizedException("The credential could not be authenticated.");
    }
    const item = descriptor.value;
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
  if (!value || typeof value !== "object" ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null) ||
      Object.getOwnPropertySymbols(value).length > 0) {
    throw new UnauthorizedException("The credential could not be authenticated.");
  }

  const subjectId = ownDataValue(value, "subjectId");
  const tenantValue = ownDataValue(value, "tenantIds");
  const activeTenantId = ownDataValue(value, "activeTenantId");
  const rolesValue = ownDataValue(value, "roles");
  const permissionsValue = ownDataValue(value, "permissions");
  const mfaVerified = ownDataValue(value, "mfaVerified");
  const attributesValue = ownDataValue(value, "attributes");
  if (!isBoundedIdentifier(subjectId)) {
    throw new UnauthorizedException("The credential could not be authenticated.");
  }

  const tenantIds = immutableStringList(tenantValue, true)!;
  if (activeTenantId !== undefined &&
      (!isBoundedIdentifier(activeTenantId) || !tenantIds.includes(activeTenantId))) {
    throw new UnauthorizedException("The credential could not be authenticated.");
  }
  if (mfaVerified !== undefined && typeof mfaVerified !== "boolean") {
    throw new UnauthorizedException("The credential could not be authenticated.");
  }

  return Object.freeze({
    subjectId,
    tenantIds,
    ...(activeTenantId === undefined ? {} : { activeTenantId }),
    ...(rolesValue === undefined ? {} : { roles: immutableStringList(rolesValue, false)! }),
    ...(permissionsValue === undefined ? {} : { permissions: immutableStringList(permissionsValue, false)! }),
    ...(mfaVerified === undefined ? {} : { mfaVerified }),
    ...(attributesValue === undefined ? {} : { attributes: immutableAttributes(attributesValue)! })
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
