import { Body, Controller, Get, Header, Post, Query, Req, BadRequestException } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AllowWithoutTenant } from "../tenancy/allow-without-tenant.decorator";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { PlatformConfigurationScope } from "./platform-configuration-registry.service";
import { PlatformRegionalSettingsService } from "./platform-regional-settings.service";

@ApiTags("platform-mac")
@Controller("platform/mac/regional-settings")
@AllowWithoutTenant()
export class PlatformRegionalSettingsController {
  constructor(private readonly regionalSettings: PlatformRegionalSettingsService) {}

  private scope(scope: unknown, tenantId: unknown): { scope: PlatformConfigurationScope; tenantId: string | null } {
    if (scope !== "platform" && scope !== "tenant") {
      throw new BadRequestException("scope must be platform or tenant.");
    }
    if (scope === "platform" && tenantId !== undefined && tenantId !== null) {
      throw new BadRequestException("Platform regional settings cannot include a tenant identifier.");
    }
    if (scope === "tenant" && (typeof tenantId !== "string" || tenantId.length < 2 || tenantId.length > 80)) {
      throw new BadRequestException("A tenant identifier is required for tenant regional settings.");
    }
    return { scope, tenantId: scope === "tenant" ? tenantId as string : null };
  }

  @Get()
  @Header("Cache-Control", "no-store, private")
  @ApiOperation({ summary: "Read versioned platform or tenant regional settings" })
  async read(
    @Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string },
    @Query("scope") scope: string,
    @Query("tenantId") tenantId?: string
  ) {
    return this.regionalSettings.read({
      principal: request.user,
      requestId: request.id,
      ...this.scope(scope, tenantId)
    });
  }

  @Post()
  @Header("Cache-Control", "no-store, private")
  @ApiOperation({
    summary: "Publish regional settings",
    description: "Uses the platform configuration registry, requiring its platform configuration grant and recent MFA step-up. Values are versioned and audit evidence is committed transactionally."
  })
  async publish(
    @Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string },
    @Body() body: { scope?: unknown; tenantId?: unknown; value?: unknown; reason?: unknown }
  ) {
    return this.regionalSettings.publish({
      principal: request.user,
      requestId: request.id,
      ...this.scope(body?.scope, body?.tenantId),
      value: body?.value,
      reason: body?.reason
    });
  }
}
