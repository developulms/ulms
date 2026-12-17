import { Body, Controller, Get, Headers, Post } from "@nestjs/common";
import { ApiExcludeController } from "@nestjs/swagger";
import { Public } from "../common/http/public.decorator";
import { AgentInternalToolService } from "./agent-internal-tool.service";

@Public()
@ApiExcludeController()
@Controller("agent/internal/tools")
export class AgentInternalToolController {
  constructor(private readonly internalTools: AgentInternalToolService) {}

  @Get()
  list(
    @Headers("x-ulms-agent-timestamp") timestamp?: string,
    @Headers("x-ulms-agent-nonce") nonce?: string,
    @Headers("x-ulms-agent-signature") signature?: string
  ) {
    return this.internalTools.listTools(timestamp, nonce, signature);
  }

  @Post("execute")
  execute(
    @Body() envelope: unknown,
    @Headers("x-ulms-agent-timestamp") timestamp?: string,
    @Headers("x-ulms-agent-nonce") nonce?: string,
    @Headers("x-ulms-agent-signature") signature?: string
  ) {
    return this.internalTools.execute(envelope, timestamp, nonce, signature);
  }
}
