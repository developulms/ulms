import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

@ApiTags("platform")
@Controller("health")
export class HealthController {
  @Get("live")
  @ApiOperation({ summary: "Process liveness probe" })
  live(): { status: "ok"; service: "ulms-api" } {
    return { status: "ok", service: "ulms-api" };
  }
}
