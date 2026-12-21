import { Controller, Get, Header, Req } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AllowWithoutTenant } from "../tenancy/allow-without-tenant.decorator";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { RequireMfa } from "../authentication/require-mfa.decorator";
import { PlatformDemoDataFixtureTemplateService } from "./platform-demo-data-fixture-template.service";

@ApiTags("platform-mac")
@Controller("platform/mac/demo-data")
@AllowWithoutTenant()
export class PlatformDemoDataFixtureTemplateController {
  constructor(private readonly templates: PlatformDemoDataFixtureTemplateService) {}

  @Get("fixtures/standard")
  @Header("Cache-Control", "no-store, private")
  @Header("Pragma", "no-cache")
  @RequireMfa()
  @ApiOperation({
    summary: "Return an audited standard synthetic demo-data template",
    description: "Requires a trusted platform administrator identity, signed recent MFA step-up and active platform.demo_data.manage grant. Returns an in-memory template only; it does not persist or activate demo data."
  })
  async getStandard(@Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string }) {
    return this.templates.getStandard({ principal: request.user, requestId: request.id });
  }
}
