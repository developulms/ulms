import { Body, Controller, Header, Param, Post, Req } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AllowWithoutTenant } from "../tenancy/allow-without-tenant.decorator";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { PlatformTenantLifecycleService } from "./platform-tenant-lifecycle.service";

@ApiTags("platform-mac")
@Controller("platform/mac/tenants")
@AllowWithoutTenant()
export class PlatformTenantLifecycleController {
  constructor(private readonly lifecycle: PlatformTenantLifecycleService) {}


  @Post()
  @Header("Cache-Control", "no-store, private")
  @Header("Pragma", "no-cache")
  @ApiOperation({
    summary: "Provision a tenant in the isolated provisioning state",
    description: "Requires a trusted platform administrator, recent signed MFA step-up and an active tenant.lifecycle.manage grant. Tenant creation and integrity-hashed audit evidence commit in one MongoDB transaction."
  })
  async provision(
    @Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string },
    @Body() body: { slug?: unknown; name?: unknown; reason?: unknown }
  ) {
    return this.lifecycle.provision({
      principal: request.user,
      requestId: request.id,
      slug: body?.slug,
      name: body?.name,
      reason: body?.reason
    });
  }

  @Post(":tenantId/lifecycle")
  @Header("Cache-Control", "no-store, private")
  @Header("Pragma", "no-cache")
  @ApiOperation({
    summary: "Apply an audited tenant lifecycle transition",
    description: "Requires a trusted identity, recent signed MFA step-up and an active tenant.lifecycle.manage platform grant. Uses optimistic concurrency and transactionally records audit evidence."
  })
  async transition(
    @Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string },
    @Param("tenantId") tenantId: string,
    @Body() body: { status?: unknown; expectedUpdatedAt?: unknown; reason?: unknown }
  ) {
    return this.lifecycle.transition({
      principal: request.user,
      requestId: request.id,
      tenantId,
      targetStatus: body?.status,
      expectedUpdatedAt: body?.expectedUpdatedAt,
      reason: body?.reason
    });
  }
}
