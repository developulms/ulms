import { Controller, Post, Req, UnauthorizedException } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { UlmsTenantRequest } from "../tenancy/tenant.types";
import { AllowWithoutTenant } from "../tenancy/allow-without-tenant.decorator";
import { AuthenticationSessionService } from "./authentication-session.service";

@ApiTags("authentication")
@Controller("auth")
export class AuthenticationController {
  constructor(private readonly sessions: AuthenticationSessionService) {}

  @Post("logout-all")
  @AllowWithoutTenant()
  @ApiOperation({ summary: "Revoke all current and earlier OIDC access tokens for the authenticated identity" })
  logoutAll(@Req() request: UlmsTenantRequest) {
    if (!request.user) throw new UnauthorizedException("An authenticated identity is required.");
    return this.sessions.logoutAll(request.user);
  }

  @Post("logout")
  @AllowWithoutTenant()
  @ApiOperation({ summary: "Revoke the current OIDC access token" })
  logout(@Req() request: UlmsTenantRequest) {
    if (!request.user) throw new UnauthorizedException("An authenticated identity is required.");
    return this.sessions.logout(request.user);
  }
}
