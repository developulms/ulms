import { Body, Controller, Header, Post, Req } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AllowWithoutTenant } from "../tenancy/allow-without-tenant.decorator";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { PlatformConfigurationRegistryService } from "./platform-configuration-registry.service";
import { RequireMfa } from "../authentication/require-mfa.decorator";

@ApiTags("platform-mac")
@Controller("platform/mac/configurations")
@AllowWithoutTenant()
export class PlatformConfigurationRegistryController {
  constructor(private readonly configurations: PlatformConfigurationRegistryService) {}

  @Post()
  @RequireMfa()
  @Header("Cache-Control", "no-store, private")
  @Header("Pragma", "no-cache")
  @ApiOperation({
    summary: "Publish a new immutable platform configuration version",
    description: "Requires a trusted platform administrator, recent signed MFA step-up and an active platform.configuration.manage grant. Configuration values are non-secret JSON; use managed secret references. Publishing and integrity-hashed audit evidence commit atomically."
  })
  async publish(
    @Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string },
    @Body() body: { scope?: unknown; tenantId?: unknown; key?: unknown; value?: unknown; reason?: unknown }
  ) {
    return this.configurations.publish({
      principal: request.user,
      requestId: request.id,
      scope: body?.scope,
      tenantId: body?.tenantId,
      key: body?.key,
      value: body?.value,
      reason: body?.reason
    });
  }
  @Post("read-current")
  @Header("Cache-Control", "no-store, private")
  @Header("Pragma", "no-cache")
  @ApiOperation({
    summary: "Read the current platform or tenant configuration version",
    description: "Requires an active platform.configuration.read grant. Scope and key inputs are accepted in a no-store POST body and reads are recorded in the platform integrity audit trail."
  })
  async readCurrent(
    @Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string },
    @Body() body: { scope?: unknown; tenantId?: unknown; key?: unknown }
  ) {
    return this.configurations.readCurrent({
      principal: request.user,
      requestId: request.id,
      scope: body?.scope,
      tenantId: body?.tenantId,
      key: body?.key
    });
  }

}