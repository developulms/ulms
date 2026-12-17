import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AgentToolRegistryService } from "./agent-tool-registry.service";

@ApiTags("agent-tools")
@Controller("agent/tools")
export class AgentToolController {
  constructor(private readonly tools: AgentToolRegistryService) {}

  @Get()
  @ApiOperation({ summary: "List tools available to the authenticated agent session" })
  list() {
    return this.tools.listTools();
  }

  @Post(":toolId/execute")
  @ApiOperation({ summary: "Execute a registered agent tool with current domain authorization" })
  execute(@Param("toolId") toolId: string, @Body() input: unknown) {
    return this.tools.execute(toolId, input);
  }
}
