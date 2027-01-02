import { Controller, Get, Header, Query, Req } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AllowWithoutTenant } from "../tenancy/allow-without-tenant.decorator";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { PlatformConfigurationRevisionInventoryService } from "./platform-configuration-revision-inventory.service";

@ApiTags("platform-mac")
@Controller("platform/mac/configurations")
@AllowWithoutTenant()
export class PlatformConfigurationRevisionInventoryController {
  constructor(private readonly revisions: PlatformConfigurationRevisionInventoryService) {}

  @Get("revisions")
  @Header("Cache-Control", "no-store, private")
  @Header("Pragma", "no-cache")
  @ApiOperation({
    summary: "Read a bounded platform configuration revision inventory",
    description: "Requires a verified platform administrator, signed recent MFA step-up and platform.configuration.manage. Returns revision metadata only; configuration values and secret references are never exposed."
  })
  async list(
    @Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string },
    @Query("configKey") configKey?: string,
    @Query("limit") limit?: string,
    @Query("offset") offset?: string
  ) {
    return this.revisions.list({ principal: request.user, requestId: request.id, configKey, limit, offset });
  }
}
