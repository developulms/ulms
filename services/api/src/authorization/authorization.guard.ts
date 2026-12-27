import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { ACCESS_REQUIREMENTS, AccessRequirements } from "./require-access.decorator";
import { UlmsTenantRequest } from "../tenancy/tenant.types";
import { types as utilTypes } from "node:util";

const MAX_IDENTIFIER_LENGTH = 128;
const MAX_ENTITLEMENTS = 500;

function isBoundedIdentifierList(value: unknown): value is readonly string[] {
  if (utilTypes.isProxy(value) || !Array.isArray(value) || value.length > MAX_ENTITLEMENTS ||
      Object.getPrototypeOf(value) !== Array.prototype) return false;

  // Do not use Array#every here: sparse slots are skipped, and reading an
  // accessor-backed slot could execute caller-controlled code in the guard.
  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1 || keys.some((key) => typeof key !== "string")) {
    return false;
  }

  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || descriptor.enumerable !== true ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
      return false;
    }
    const item: unknown = descriptor.value;
    if (
      typeof item !== "string" ||
      item.length === 0 ||
      item.length > MAX_IDENTIFIER_LENGTH ||
      item !== item.trim()
    ) {
      return false;
    }
  }
  return true;
}

@Injectable()
export class AuthorizationGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requirements = this.reflector.getAllAndOverride<AccessRequirements>(ACCESS_REQUIREMENTS, [
      context.getHandler(),
      context.getClass()
    ]);
    if (!requirements) return true;

    const request = context.switchToHttp().getRequest<UlmsTenantRequest>();
    const principal = request.user;
    if (!principal) throw new UnauthorizedException("Authentication is required.");

    // Route RBAC runs in the guard phase, before interceptors establish
    // AsyncLocalStorage. Bind the route decision directly to the tenant
    // selection already validated by TenantContextGuard.
    const tenantId = request.ulmsTenantId;
    if (
      typeof tenantId !== "string" ||
      tenantId.length === 0 ||
      tenantId.length > MAX_IDENTIFIER_LENGTH ||
      tenantId !== tenantId.trim() ||
      !isBoundedIdentifierList(principal.tenantIds) ||
      !principal.tenantIds.includes(tenantId)
    ) {
      throw new ForbiddenException("The authenticated identity is not authorized in the selected tenant.");
    }

    const permissions = principal.permissions ?? [];
    const roles = principal.roles ?? [];
    if (!isBoundedIdentifierList(permissions) || !isBoundedIdentifierList(roles)) {
      throw new ForbiddenException("The authenticated identity contains invalid route entitlements.");
    }
    if ((requirements.permissions ?? []).some((permission) => !permissions.includes(permission))) {
      throw new ForbiddenException("The subject lacks a required permission.");
    }

    if (requirements.anyRoles?.length && !requirements.anyRoles.some((role) => roles.includes(role))) {
      throw new ForbiddenException("The subject does not hold an allowed role.");
    }

    return true;
  }
}
