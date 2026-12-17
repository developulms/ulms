import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AgentModelGateway } from "./agent-model-gateway.service";

@ApiTags("agent")
@Controller("agent/status")
export class AgentModelStatusController {
  constructor(private readonly gateway: AgentModelGateway) {}

  @Get()
  @ApiOperation({ summary: "Read the authenticated agent provider availability and circuit status" })
  status() {
    return {
      configured: this.gateway.isConfigured,
      circuit: this.gateway.circuitStatus
    };
  }
}
