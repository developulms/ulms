import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AgentUsageService } from "./agent-usage.service";

@ApiTags("agent-usage")
@Controller("agent/usage")
export class AgentUsageController {
  constructor(private readonly usage: AgentUsageService) {}

  @Get()
  @ApiOperation({ summary: "Read the authenticated subject's tenant-scoped agent token usage" })
  summary() {
    return this.usage.getSummary();
  }
}
