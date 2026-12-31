import { BadRequestException, Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AgentApprovalService } from "./agent-approval.service";

function bodyRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) {
    throw new BadRequestException("A JSON object body is required.");
  }
  return value as Record<string, unknown>;
}

function parseLimit(value?: string): number {
  if (value === undefined) return 50;
  if (!/^[1-9]\d{0,2}$/.test(value)) throw new BadRequestException("Limit must be a positive integer.");
  return Math.min(Number(value), 100);
}

@ApiTags("agent-approvals")
@Controller("agent/approvals")
export class AgentApprovalController {
  constructor(private readonly approvals: AgentApprovalService) {}

  @Get("mine")
  @ApiOperation({ summary: "List the authenticated requester's own approval decisions and pending requests" })
  mine(@Query("limit") limit?: string) {
    return this.approvals.listRequested(parseLimit(limit));
  }

  @Get()
  @ApiOperation({ summary: "List pending agent actions awaiting an authorized reviewer" })
  list(@Query("limit") limit?: string) {
    return this.approvals.listPending(parseLimit(limit));
  }

  @Post()
  @ApiOperation({ summary: "Request independent approval for a proposed agent tool action" })
  request(@Body() body: unknown) {
    const value = bodyRecord(body);
    return this.approvals.request({
      conversationId: value.conversationId as string,
      toolId: value.toolId as string,
      summary: value.summary as string,
      arguments: value.arguments
    });
  }

  @Post(":approvalId/execute")
  @ApiOperation({ summary: "Execute the requester's independently approved draft assignment with current authorization" })
  execute(@Param("approvalId") approvalId: string) {
    return this.approvals.execute(approvalId);
  }

  @Post(":approvalId/decision")
  @ApiOperation({ summary: "Approve or reject a pending agent action with MFA and separation of duties" })
  decide(@Param("approvalId") approvalId: string, @Body() body: unknown) {
    const value = bodyRecord(body);
    if (value.decision !== "APPROVED" && value.decision !== "REJECTED") {
      throw new BadRequestException("Decision must be APPROVED or REJECTED.");
    }
    if (value.reason !== undefined && typeof value.reason !== "string") {
      throw new BadRequestException("Decision reason must be text.");
    }
    return this.approvals.decide(approvalId, value.decision, value.reason as string | undefined);
  }
}
