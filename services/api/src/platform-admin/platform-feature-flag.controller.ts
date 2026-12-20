import { BadRequestException, Body, Controller, Get, Header, Post, Query, Req } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AllowWithoutTenant } from "../tenancy/allow-without-tenant.decorator";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { PlatformConfigurationScope } from "./platform-configuration-registry.service";
import { PlatformFeatureFlagService } from "./platform-feature-flag.service";

@ApiTags("platform-mac")
@Controller("platform/mac/feature-flags")
@AllowWithoutTenant()
export class PlatformFeatureFlagController {
  constructor(private readonly flags: PlatformFeatureFlagService) {}

  private scope(scope: unknown, tenantId: unknown): { scope: PlatformConfigurationScope; tenantId: string | null } {
    if (scope !== "platform" && scope !== "tenant") {
      throw new BadRequestException("scope must be platform or tenant.");
    }
    if (scope === "platform" && tenantId !== undefined && tenantId !== null) {
      throw new BadRequestException("Platform feature flags cannot include a tenant identifier.");
    }
    if (scope === "tenant" && (typeof tenantId !== "string" || tenantId.length < 2 || tenantId.length > 80)) {
      throw new BadRequestException("A tenant identifier is required for tenant feature flags.");
    }
    return { scope, tenantId: scope === "tenant" ? tenantId as string : null };
  }

  @Post()
  @Header("Cache-Control", "no-store, private")
  @ApiOperation({
    summary: "Publish a versioned platform or tenant feature flag",
    description: "Requires the existing platform configuration manage grant and recent MFA step-up; publishing is transactionally audited."
  })
  async publish(
    @Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string },
    @Body() body: { scope?: unknown; tenantId?: unknown; flagKey?: unknown; value?: unknown; reason?: unknown }
  ) {
    return this.flags.publish({
      principal: request.user, requestId: request.id,
      ...this.scope(body?.scope, body?.tenantId),
      flagKey: body?.flagKey, value: body?.value, reason: body?.reason
    });
  }

  @Get("evaluate")
  @Header("Cache-Control", "no-store, private")
  @ApiOperation({
    summary: "Preview a deterministic feature flag decision",
    description: "Platform administrators can inspect tenant override and platform fallback decisions. The subject bucket is stable for a given flag key and subject identifier."
  })
  async evaluate(
    @Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string },
    @Query("flagKey") flagKey: string,
    @Query("tenantId") tenantId: string | undefined,
    @Query("subjectId") subjectId: string
  ) {
    return this.flags.evaluate({
      principal: request.user, requestId: request.id,
      flagKey, tenantId: tenantId ?? null, subjectId
    });
  }
}
