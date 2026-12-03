import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Public } from "./common/http/public.decorator";
import { MongoService } from "./database/mongo.service";

@Public()
@ApiTags("platform")
@Controller("health")
export class HealthController {
  constructor(private readonly mongo: MongoService) {}

  @Get("live")
  @ApiOperation({ summary: "Process liveness probe" })
  live(): { status: "ok"; service: "ulms-api" } {
    return { status: "ok", service: "ulms-api" };
  }

  @Get("ready")
  @ApiOperation({ summary: "Dependency readiness probe" })
  async ready(): Promise<{ status: "ready"; database: "connected" }> {
    if (!(await this.mongo.ping())) {
      throw new ServiceUnavailableException("MongoDB is not available.");
    }
    return { status: "ready", database: "connected" };
  }
}
