import { Controller, Get, Header, Query, Req } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AllowWithoutTenant } from "../tenancy/allow-without-tenant.decorator";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { RequireMfa } from "../authentication/require-mfa.decorator";
import { PlatformAuditReadService } from "./platform-audit-read.service";

@ApiTags("platform-mac")
@Controller("platform/mac/audit")
@AllowWithoutTenant()
export class PlatformAuditReadController {
  constructor(private readonly audit: PlatformAuditReadService) {}

  @Get("events")
  @Header("Cache-Control", "no-store, private")
  @Header("Pragma", "no-cache")
  @RequireMfa()
  @ApiOperation({ summary: "Read a bounded platform audit event page", description: "Requires signed recent MFA step-up and an active audit.read platform grant. Access decisions are transactionally audited." })
  async list(@Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string },
    @Query("from") from?: string, @Query("to") to?: string,
    @Query("limit") limit?: string, @Query("afterEventId") afterEventId?: string) {
    return this.audit.list({ principal: request.user, requestId: request.id, from, to, limit, afterEventId });
  }

  @Get("events/export")
  @Header("Cache-Control", "no-store, private")
  @Header("Pragma", "no-cache")
  @Header("Content-Type", "application/json; charset=utf-8")
  @Header("Content-Disposition", "attachment; filename=\"ulms-platform-audit-export.json\"")
  @RequireMfa()
  @ApiOperation({ summary: "Export a bounded platform audit event page", description: "Requires signed recent MFA step-up and an active audit.export platform grant. Export decisions are transactionally audited." })
  async export(@Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string },
    @Query("from") from?: string, @Query("to") to?: string,
    @Query("limit") limit?: string, @Query("afterEventId") afterEventId?: string) {
    return this.audit.export({ principal: request.user, requestId: request.id, from, to, limit, afterEventId });
  }
}
