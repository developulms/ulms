import { Controller, Get, Inject, ServiceUnavailableException } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Public } from "./common/http/public.decorator";
import { TRUSTED_CREDENTIAL_RESOLVER, TrustedCredentialResolver } from "./authentication/credential-resolver";
import { MongoService } from "./database/mongo.service";

@Public()
@ApiTags("platform")
@Controller("health")
export class HealthController {
  constructor(
    private readonly mongo: MongoService,
    @Inject(TRUSTED_CREDENTIAL_RESOLVER) private readonly credentialResolver: TrustedCredentialResolver
  ) {}

  @Get("live")
  @ApiOperation({ summary: "Process liveness probe" })
  live(): { status: "ok"; service: "ulms-api" } {
    return { status: "ok", service: "ulms-api" };
  }

  @Get("ready")
  @ApiOperation({ summary: "Dependency and security readiness probe" })
  async ready(): Promise<{ status: "ready"; database: "connected"; authentication: "configured" }> {
    if (!(await this.mongo.ping())) {
      throw new ServiceUnavailableException("MongoDB is not available.");
    }
    if (!this.credentialResolver.isConfigured()) {
      throw new ServiceUnavailableException("A trusted authentication provider is not configured.");
    }
    return { status: "ready", database: "connected", authentication: "configured" };
  }
}
