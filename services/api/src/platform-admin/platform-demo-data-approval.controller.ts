import { Body, Controller, Param, Post, Req } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AllowWithoutTenant } from "../tenancy/allow-without-tenant.decorator";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { PlatformDemoDataApprovalService } from "./platform-demo-data-approval.service";

@ApiTags("platform-mac")
@Controller("platform/mac/demo-data")
@AllowWithoutTenant()
export class PlatformDemoDataApprovalController {
  constructor(private readonly approvals: PlatformDemoDataApprovalService) {}

  @Post("approvals")
  @ApiOperation({
    summary: "Request a second-person approval for a synthetic demo-data operation",
    description: "Requires trusted platform-admin identity, recent signed MFA step-up and platform.demo_data.manage. Requests remain pending until a different administrator with platform.action.approve decides them."
  })
  async request(
    @Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string },
    @Body() body: { action?: unknown; datasetId?: unknown; dataset?: unknown }
  ) {
    return this.approvals.request({
      principal: request.user,
      requestId: request.id,
      action: body?.action,
      datasetId: body?.datasetId,
      dataset: body?.dataset
    });
  }

  @Post("approvals/:approvalId/decision")
  @ApiOperation({
    summary: "Record an independent platform-admin approval decision",
    description: "Requires trusted platform-admin identity, recent signed MFA step-up and platform.action.approve. The requester cannot decide their own request; decisions are expiry-bound, single-use and transactionally audited."
  })
  async decide(
    @Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string },
    @Param("approvalId") approvalId: string,
    @Body() body: { decision?: unknown }
  ) {
    return this.approvals.decide({
      principal: request.user,
      requestId: request.id,
      approvalId,
      decision: body?.decision
    });
  }
}
