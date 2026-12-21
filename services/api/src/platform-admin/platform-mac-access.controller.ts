import { Controller, Get, Header, Req } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AllowWithoutTenant } from "../tenancy/allow-without-tenant.decorator";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { RequireMfa } from "../authentication/require-mfa.decorator";
import { PlatformMacAccessService } from "./platform-mac-access.service";

@ApiTags("platform-mac")
@Controller("platform/mac/access")
@AllowWithoutTenant()
export class PlatformMacAccessController {
  constructor(private readonly access: PlatformMacAccessService) {}

  @Get("hosting")
  @Header("Cache-Control", "no-store, private")
  @Header("Pragma", "no-cache")
  @RequireMfa()
  @ApiOperation({
    summary: "Verify access to the privileged Cloud and Hosting workspace",
    description: "Requires a trusted identity, signed recent MFA step-up and an active platform.hosting.manage grant. Every decision is transactionally audited."
  })
  async hosting(@Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string }) {
    return this.access.authorizeHosting({
      principal: request.user,
      requestId: request.id
    });
  }
}
