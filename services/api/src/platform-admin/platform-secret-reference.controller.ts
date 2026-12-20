import { BadRequestException, Body, Controller, Header, Post, Req } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AllowWithoutTenant } from "../tenancy/allow-without-tenant.decorator";
import { UlmsAuthenticatedPrincipal } from "../tenancy/tenant.types";
import { PlatformConfigurationScope } from "./platform-configuration-registry.service";
import { PlatformSecretReferenceService } from "./platform-secret-reference.service";
import { RequireMfa } from "../authentication/require-mfa.decorator";

@ApiTags("platform-mac")
@Controller("platform/mac/secret-references")
@AllowWithoutTenant()
export class PlatformSecretReferenceController {
  constructor(private readonly secrets: PlatformSecretReferenceService) {}

  private scope(scope: unknown, tenantId: unknown): { scope: PlatformConfigurationScope; tenantId: string | null } {
    if (scope !== "platform" && scope !== "tenant") throw new BadRequestException("scope must be platform or tenant.");
    if (scope === "platform" && tenantId !== undefined && tenantId !== null) {
      throw new BadRequestException("Platform credentials cannot include a tenant identifier.");
    }
    if (scope === "tenant" && (typeof tenantId !== "string" || tenantId.length < 2 || tenantId.length > 80)) {
      throw new BadRequestException("A tenant identifier is required for tenant credentials.");
    }
    return { scope, tenantId: scope === "tenant" ? tenantId as string : null };
  }

  @Post("read")
  @Header("Cache-Control", "no-store, private")
  @Header("Pragma", "no-cache")
  @ApiOperation({ summary: "Read managed credential metadata without disclosing its secret reference or value" })
  async read(
    @Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string },
    @Body() body: { scope?: unknown; tenantId?: unknown; credentialKey?: unknown }
  ) {
    return this.secrets.read({
      principal: request.user, requestId: request.id,
      ...this.scope(body?.scope, body?.tenantId), credentialKey: body?.credentialKey
    });
  }

  @Post()
  @RequireMfa()
  @Header("Cache-Control", "no-store, private")
  @Header("Pragma", "no-cache")
  @ApiOperation({
    summary: "Publish a versioned managed secret reference",
    description: "Accepts vault/secret-manager references only, never raw credential material. Uses privileged configuration grants, MFA step-up, immutable versions and transactional audit evidence."
  })
  async publish(
    @Req() request: { user?: UlmsAuthenticatedPrincipal; id?: string },
    @Body() body: { scope?: unknown; tenantId?: unknown; credentialKey?: unknown; value?: unknown; reason?: unknown }
  ) {
    return this.secrets.publish({
      principal: request.user, requestId: request.id,
      ...this.scope(body?.scope, body?.tenantId),
      credentialKey: body?.credentialKey, value: body?.value, reason: body?.reason
    });
  }
}
