import { Controller, Get, Header, Req } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AllowWithoutTenant } from "../tenancy/allow-without-tenant.decorator";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { MadOverviewService } from "./mad-overview.service";

@ApiTags("platform-mad")
@Controller("platform/mad")
@AllowWithoutTenant()
export class MadOverviewController {
  constructor(private readonly overview: MadOverviewService) {}
  @Get("overview")
  @Header("Cache-Control", "no-store, private")
  @Header("Pragma", "no-cache")
  @ApiOperation({
    summary: "Read aggregate Master Admin Dashboard operational metrics",
    description: "Returns aggregate counts only. Requires verified platform-admin identity, recent signed MFA step-up and an active audit.read grant. The read is transactionally audited."
  })
  async read(@Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string }) {
    return this.overview.read({ principal: request.user, requestId: request.id });
  }
}
