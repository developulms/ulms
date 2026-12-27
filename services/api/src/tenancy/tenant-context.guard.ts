import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { types as utilTypes } from "node:util";
import { IS_PUBLIC_ROUTE } from "../common/http/public.decorator";
import { ALLOW_WITHOUT_TENANT } from "./allow-without-tenant.decorator";
import { UlmsTenantRequest } from "./tenant.types";

const MAX_TENANT_IDENTIFIER_LENGTH = 128;
const MAX_TENANT_MEMBERSHIPS = 100;

function readOwnDataProperty(value: object, key: string): { present: boolean; value?: unknown } {
  if (utilTypes.isProxy(value)) {
    throw new UnauthorizedException("Authenticated request data must not be Proxy-backed.");
  }
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  if (!descriptor) return { present: false };
  if (!descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
    throw new UnauthorizedException("The authenticated tenant membership is malformed.");
  }
  return { present: true, value: descriptor.value };
}

function isTenantIdentifier(value: unknown): value is string {
  return typeof value === "string" &&
    value.length > 0 &&
    value.length <= MAX_TENANT_IDENTIFIER_LENGTH &&
    value.trim() === value;
}

function readTenantMemberships(principal: object): readonly string[] {
  const subject = readOwnDataProperty(principal, "subjectId").value;
  const membershipsValue = readOwnDataProperty(principal, "tenantIds").value;
  if (!isTenantIdentifier(subject) || utilTypes.isProxy(membershipsValue) || !Array.isArray(membershipsValue)) {
    throw new UnauthorizedException("An authenticated tenant membership is required.");
  }

  if (
    Object.getPrototypeOf(membershipsValue) !== Array.prototype ||
    membershipsValue.length === 0 ||
    membershipsValue.length > MAX_TENANT_MEMBERSHIPS ||
    Reflect.ownKeys(membershipsValue).length !== membershipsValue.length + 1
  ) {
    throw new UnauthorizedException("The authenticated tenant membership is malformed.");
  }

  const memberships: string[] = [];
  const seen = new Set<string>();
  for (let index = 0; index < membershipsValue.length; index += 1) {
    const item = readOwnDataProperty(membershipsValue, String(index));
    if (!item.present || !isTenantIdentifier(item.value) || seen.has(item.value)) {
      throw new UnauthorizedException("The authenticated tenant membership is malformed.");
    }
    seen.add(item.value);
    memberships.push(item.value);
  }
  return Object.freeze(memberships);
}

@Injectable()
export class TenantContextGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_ROUTE, [
      context.getHandler(),
      context.getClass()
    ]);
    if (isPublic) return true;
    const allowWithoutTenant = this.reflector.getAllAndOverride<boolean>(ALLOW_WITHOUT_TENANT, [
      context.getHandler(),
      context.getClass()
    ]);
    if (allowWithoutTenant) return true;

    const request = context.switchToHttp().getRequest<UlmsTenantRequest>();
    const principal = request.user;
    if (!principal || typeof principal !== "object" || utilTypes.isProxy(principal) || Array.isArray(principal)) {
      throw new UnauthorizedException("An authenticated tenant membership is required.");
    }

    const tenantIds = readTenantMemberships(principal);
    const activeTenantClaim = readOwnDataProperty(principal, "activeTenantId");
    const activeTenantId = activeTenantClaim.value;
    if (activeTenantClaim.present &&
        (!isTenantIdentifier(activeTenantId) || !tenantIds.includes(activeTenantId))) {
      throw new ForbiddenException("The active tenant is not part of the authenticated membership.");
    }

    const headers: unknown = request.headers;
    if (!headers || typeof headers !== "object" || Array.isArray(headers) || utilTypes.isProxy(headers)) {
      throw new BadRequestException("Request headers must be an ordinary data record.");
    }
    const headerValue: unknown = readOwnDataProperty(headers, "x-tenant-id").value;
    if (Array.isArray(headerValue)) {
      throw new BadRequestException("X-Tenant-ID must be supplied at most once.");
    }
    if (headerValue !== undefined && !isTenantIdentifier(headerValue)) {
      throw new BadRequestException("X-Tenant-ID must be a non-empty, trimmed identifier of at most 128 characters.");
    }

    const requestedTenantId = headerValue as string | undefined;
    const tenantId = requestedTenantId || activeTenantId as string | undefined ||
      (tenantIds.length === 1 ? tenantIds[0] : undefined);

    if (!tenantId) {
      throw new BadRequestException("Select a tenant using X-Tenant-ID.");
    }
    if (!tenantIds.includes(tenantId)) {
      throw new ForbiddenException("The authenticated identity is not a member of the selected tenant.");
    }

    request.ulmsTenantId = tenantId;
    return true;
  }
}
