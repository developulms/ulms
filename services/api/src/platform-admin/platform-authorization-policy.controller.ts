import { Body, Controller, Header, Param, Post, Req } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AllowWithoutTenant } from "../tenancy/allow-without-tenant.decorator";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { PlatformAuthorizationPolicyService } from "./platform-authorization-policy.service";

@ApiTags("platform-mac")
@Controller("platform/mac/authorization-policies")
@AllowWithoutTenant()
export class PlatformAuthorizationPolicyController {
  constructor(private readonly policies: PlatformAuthorizationPolicyService) {}

  @Post("approvals")
  @Header("Cache-Control", "no-store, private")
  @Header("Pragma", "no-cache")
  @ApiOperation({
    summary: "Request independent approval for a tenant authorization policy change",
    description: "Requires a trusted platform administrator identity, recent signed MFA step-up and platform.policy.manage. The exact normalized policy payload is hashed and remains unapplied until an independent administrator approves it."
  })
  async requestApproval(
    @Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string },
    @Body() body: { policy?: unknown }
  ) {
    return this.policies.requestApproval({
      principal: request.user,
      requestId: request.id,
      policy: body?.policy
    });
  }

  @Post("approvals/:approvalId/decision")
  @Header("Cache-Control", "no-store, private")
  @Header("Pragma", "no-cache")
  @ApiOperation({
    summary: "Record an independent security-policy approval decision",
    description: "Requires platform.action.approve and recent signed MFA. The requester cannot approve their own request; decisions are expiry-bound, single-use and transactionally audited."
  })
  async decide(
    @Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string },
    @Param("approvalId") approvalId: string,
    @Body() body: { decision?: unknown }
  ) {
    return this.policies.decide({
      principal: request.user,
      requestId: request.id,
      approvalId,
      decision: body?.decision
    });
  }

  @Post("apply")
  @Header("Cache-Control", "no-store, private")
  @Header("Pragma", "no-cache")
  @ApiOperation({
    summary: "Apply the exact independently approved authorization policy",
    description: "Requires platform.policy.manage and recent signed MFA. The payload must exactly match the approved hash; the executor must differ from the approver; application and audit evidence commit in one MongoDB transaction."
  })
  async apply(
    @Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string },
    @Body() body: { approvalId?: string; policy?: unknown }
  ) {
    return this.policies.apply({
      principal: request.user,
      requestId: request.id,
      approvalId: typeof body?.approvalId === "string" ? body.approvalId : "",
      policy: body?.policy
    });
  }
}
