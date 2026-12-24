import { Body, Controller, Get, Header, Post, Query, Req } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AllowWithoutTenant } from "../tenancy/allow-without-tenant.decorator";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { PlatformHostingProviderService } from "./platform-hosting-provider.service";

@ApiTags("platform-mac")
@Controller("platform/mac/hosting/providers")
@AllowWithoutTenant()
export class PlatformHostingProviderController {
  constructor(private readonly providers: PlatformHostingProviderService) {}

  @Get()
  @Header("Cache-Control", "no-store, private")
  @Header("Pragma", "no-cache")
  @ApiOperation({
    summary: "List registered hosting provider capability manifests",
    description: "Requires a trusted platform administrator, active hosting permission and recent signed MFA step-up. Secret values are never returned."
  })
  async list(
    @Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string },
    @Query("limit") limit?: string,
    @Query("offset") offset?: string
  ) {
    return this.providers.list({ principal: request.user, requestId: request.id, limit, offset });
  }

  @Post()
  @Header("Cache-Control", "no-store, private")
  @ApiOperation({
    summary: "Register a validated hosting provider capability manifest",
    description: "Requires privileged hosting authorization and recent MFA. Only a secret-manager reference is accepted; this endpoint does not connect to or provision the provider."
  })
  async register(
    @Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string },
    @Body() manifest: unknown
  ) {
    return this.providers.register({ principal: request.user, requestId: request.id, manifest });
  }
}
