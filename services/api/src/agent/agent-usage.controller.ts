import { BadRequestException, Controller, Get, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AgentConversationService } from "./agent-conversation.service";

function pageSize(value?: string): number | undefined {
  if (value === undefined) return undefined;
  if (!/^[1-9]\\d{0,2}$/.test(value)) {
    throw new BadRequestException("Limit must be a positive integer.");
  }
  return Number(value);
}

@ApiTags("agent")
@Controller("agent/usage")
export class AgentUsageController {
  constructor(private readonly conversations: AgentConversationService) {}

  @Get("mine")
  @ApiOperation({ summary: "Read provider-reported model token usage for the authenticated subject" })
  listMine(@Query("limit") limit?: string) {
    return this.conversations.listMyUsage(pageSize(limit));
  }
}
