import { Body, Controller, Param, Put, Req, UsePipes, ValidationPipe } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AllowWithoutTenant } from "./allow-without-tenant.decorator";
import { UlmsAuthenticatedPrincipal } from "./tenant.types";
import { TenantLifecycleService } from "./tenant-lifecycle.service";

@ApiTags("platform-mac")
@Controller("platform/mac/tenants")
@AllowWithoutTenant()
export class TenantLifecycleController {
  constructor(private readonly lifecycle: TenantLifecycleService) {}

  @Put(":slug/lifecycle")
  @ApiOperation({
    summary: "Apply an audited tenant lifecycle transition",
    description: "Requires a platform.tenant.manage grant and a signed recent platform-admin MFA step-up. Uses optimistic concurrency and atomically commits the tenant registry update with its integrity-protected platform audit event."
  })
  async transition(
    @Param("slug") slug: string,
    @Body() body: { action?: unknown; reason?: unknown; expectedUpdatedAt?: unknown },
    @Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string }
  ) {
    return this.lifecycle.transition({
      principal: request.user,
      requestId: request.id,
      slug,
      action: body?.action,
      reason: body?.reason,
      expectedUpdatedAt: body?.expectedUpdatedAt
    });
  }
}
