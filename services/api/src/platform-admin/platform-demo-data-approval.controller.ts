import { Body, Controller, Get, Header, Param, Post, Req } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AllowWithoutTenant } from "../tenancy/allow-without-tenant.decorator";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { PlatformDemoDataApprovalService } from "./platform-demo-data-approval.service";

@ApiTags("platform-mac")
@Controller("platform/mac/demo-data")
@AllowWithoutTenant()
export class PlatformDemoDataApprovalController {
  constructor(private readonly approvals: PlatformDemoDataApprovalService) {}

  @Get("approvals")
  @Header("Cache-Control", "no-store, private")
  @Header("Pragma", "no-cache")
  @ApiOperation({
    summary: "Read the pending independent demo-data approval queue",
    description: "Returns bounded approval metadata only to an authorized second administrator with recent signed MFA step-up and platform.action.approve. The requester cannot see their own request in this decision queue."
  })
  async listPending(@Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string }) {
    return this.approvals.listPending({ principal: request.user, requestId: request.id });
  }

  @Post("approvals")
  @Header("Cache-Control", "no-store, private")
  @Header("Pragma", "no-cache")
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

  @Get("approvals/:approvalId")
  @Header("Cache-Control", "no-store, private")
  @Header("Pragma", "no-cache")
  @ApiOperation({
    summary: "Read the requesting administrator's own approval status",
    description: "Returns status metadata only to the original requester with platform.demo_data.manage and recent signed MFA step-up. Dataset contents are never returned."
  })
  async getOwnStatus(
    @Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string },
    @Param("approvalId") approvalId: string
  ) {
    return this.approvals.getOwnStatus({
      principal: request.user, requestId: request.id, approvalId
    });
  }

  @Post("approvals/:approvalId/decision")
  @Header("Cache-Control", "no-store, private")
  @Header("Pragma", "no-cache")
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
  @Post("approvals/:approvalId/execute")
  @Header("Cache-Control", "no-store, private")
  @Header("Pragma", "no-cache")
  @ApiOperation({
    summary: "Execute an independently approved synthetic demo-data operation",
    description: "Only the original requester may execute their own unexpired approval, after a different administrator has approved it. Requires recent signed MFA step-up and platform.demo_data.manage. Dataset mutation and approval consumption are committed with audit evidence in one MongoDB transaction. New datasets are created disabled and hidden; removal requires the dataset to already be disabled and hidden."
  })
  async execute(
    @Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string },
    @Param("approvalId") approvalId: string
  ) {
    return this.approvals.execute({ principal: request.user, requestId: request.id, approvalId });
  }

}
