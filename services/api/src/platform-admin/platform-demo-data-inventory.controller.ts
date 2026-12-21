import { Controller, Get, Header, Req } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AllowWithoutTenant } from "../tenancy/allow-without-tenant.decorator";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { RequireMfa } from "../authentication/require-mfa.decorator";
import { PlatformDemoDataInventoryService } from "./platform-demo-data-inventory.service";

@ApiTags("platform-mac")
@Controller("platform/mac/demo-data")
@AllowWithoutTenant()
export class PlatformDemoDataInventoryController {
  constructor(private readonly inventory: PlatformDemoDataInventoryService) {}

  @Get()
  @Header("Cache-Control", "no-store, private")
  @Header("Pragma", "no-cache")
  @RequireMfa()
  @ApiOperation({
    summary: "Read the bounded MAC synthetic demo-data inventory",
    description: "Returns dataset metadata only. Requires a verified platform administrator identity, signed recent MFA step-up and an active platform.demo_data.manage grant. Every decision is transactionally audited."
  })
  async list(@Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string }) {
    return this.inventory.list({ principal: request.user, requestId: request.id });
  }
}
