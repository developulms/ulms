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
import { UlmsTenantRequest } from "../tenancy/tenant.types";
import { TRUSTED_CREDENTIAL_RESOLVER, TrustedCredentialResolver } from "./credential-resolver";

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
    if (
      !principal ||
      typeof principal.subjectId !== "string" ||
      principal.subjectId.trim().length === 0 ||
      !Array.isArray(principal.tenantIds) ||
      principal.tenantIds.length === 0 ||
      principal.tenantIds.some((tenantId) => typeof tenantId !== "string" || tenantId.trim().length === 0) ||
      (principal.roles !== undefined && (!Array.isArray(principal.roles) || principal.roles.some((role) => typeof role !== "string"))) ||
      (principal.permissions !== undefined && (!Array.isArray(principal.permissions) || principal.permissions.some((permission) => typeof permission !== "string"))) ||
      (principal.mfaVerified !== undefined && typeof principal.mfaVerified !== "boolean")
    ) {
      throw new UnauthorizedException("The credential could not be authenticated.");
    }

    request.user = principal;
    return true;
  }
}
