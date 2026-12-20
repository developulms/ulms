import { Controller, Get, Header, Query, Req } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AllowWithoutTenant } from "../tenancy/allow-without-tenant.decorator";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { PlatformAdminGrantInventoryService } from "./platform-admin-grant-inventory.service";
import { RequireMfa } from "../authentication/require-mfa.decorator";

@ApiTags("platform-mac")
@Controller("platform/mac/grants")
@AllowWithoutTenant()
export class PlatformAdminGrantInventoryController {
  constructor(private readonly inventory: PlatformAdminGrantInventoryService) {}

  @Get()
  @RequireMfa()
  @Header("Cache-Control", "no-store, private")
  @Header("Pragma", "no-cache")
  @ApiOperation({
    summary: "Read a bounded platform administrator grant inventory",
    description: "Requires a trusted identity, recent signed MFA step-up and an active platform.grant.manage grant. Every decision is transactionally audited."
  })
  async list(
    @Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string },
    @Query("limit") limit?: string,
    @Query("offset") offset?: string
  ) {
    return this.inventory.list({
      principal: request.user,
      requestId: request.id,
      limit,
      offset
    });
  }
}
