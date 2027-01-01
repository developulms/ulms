import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AgentModelGateway } from "./agent-model-gateway.service";

@ApiTags("agent")
@Controller("agent/status")
export class AgentModelStatusController {
  constructor(private readonly gateway: AgentModelGateway) {}

  @Get()
  @ApiOperation({ summary: "Read the authenticated agent provider configuration and circuit-breaker state" })
  status() {
    const circuit = this.gateway.circuitStatus;
    try {
      const configured = this.gateway.isConfigured;
      return {
        configured,
        configurationState: configured ? "configured" as const : "unconfigured" as const,
        circuit
      };
    } catch {
      // Invalid process or MAC configuration is a runtime state, not a reason
      // for the status endpoint to fail or expose configuration/secret details.
      return {
        configured: false,
        configurationState: "invalid" as const,
        circuit
      };
    }
  }
}
