import { Controller, Get, Post, Req, UnauthorizedException } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { UlmsTenantRequest } from "../tenancy/tenant.types";
import { AllowWithoutTenant } from "../tenancy/allow-without-tenant.decorator";
import { AuthenticationSessionService } from "./authentication-session.service";

@ApiTags("authentication")
@Controller("auth")
export class AuthenticationController {
  constructor(private readonly sessions: AuthenticationSessionService) {}

  @Get("session")
  @AllowWithoutTenant()
  @ApiOperation({ summary: "Return the authenticated subject's verified tenant memberships" })
  session(@Req() request: UlmsTenantRequest) {
    const principal = request.user;
    if (!principal) throw new UnauthorizedException("An authenticated identity is required.");
    return {
      subjectId: principal.subjectId,
      tenantIds: [...principal.tenantIds],
      ...(principal.activeTenantId ? { activeTenantId: principal.activeTenantId } : {})
    };
  }

  @Post("logout")
  @AllowWithoutTenant()
  @ApiOperation({ summary: "Revoke the current OIDC access token" })
  logout(@Req() request: UlmsTenantRequest) {
    if (!request.user) throw new UnauthorizedException("An authenticated identity is required.");
    return this.sessions.logout(request.user);
  }
}
