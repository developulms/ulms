import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { IS_PUBLIC_ROUTE } from "../common/http/public.decorator";
import { ALLOW_WITHOUT_TENANT } from "./allow-without-tenant.decorator";
import { UlmsTenantRequest } from "./tenant.types";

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

    if (
      !principal ||
      typeof principal.subjectId !== "string" ||
      principal.subjectId.trim().length === 0 ||
      !Array.isArray(principal.tenantIds) ||
      principal.tenantIds.length === 0 ||
      principal.tenantIds.some((id) => typeof id !== "string" || id.trim().length === 0)
    ) {
      throw new UnauthorizedException("An authenticated tenant membership is required.");
    }

    const headerValue: unknown = request.headers["x-tenant-id"];
    if (Array.isArray(headerValue)) {
      throw new BadRequestException("X-Tenant-ID must be supplied at most once.");
    }
    if (headerValue !== undefined &&
        (typeof headerValue !== "string" || headerValue.length === 0 ||
         headerValue.length > 128 || headerValue !== headerValue.trim())) {
      throw new BadRequestException("X-Tenant-ID must be a non-empty, trimmed identifier of at most 128 characters.");
    }

    const requestedTenantId = headerValue as string | undefined;
    const activeTenantId = principal.activeTenantId;
    if (activeTenantId && !principal.tenantIds.includes(activeTenantId)) {
      throw new ForbiddenException("The active tenant is not part of the authenticated membership.");
    }

    const tenantId = requestedTenantId || activeTenantId ||
      (principal.tenantIds.length === 1 ? principal.tenantIds[0] : undefined);

    if (!tenantId) {
      throw new BadRequestException("Select a tenant using X-Tenant-ID.");
    }
    if (tenantId.length > 128 || !principal.tenantIds.includes(tenantId)) {
      throw new ForbiddenException("The authenticated identity is not a member of the selected tenant.");
    }

    request.ulmsTenantId = tenantId;
    return true;
  }
}
