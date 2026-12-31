import { BadRequestException, Body, Controller, Get, Param, Post, Query, Sse } from "@nestjs/common";
import type { MessageEvent } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AgentConversationService } from "./agent-conversation.service";
import { isAgentProductProfileId } from "./agent-product-profiles";
import type { AgentProductProfileId } from "./agent-product-profiles";

function recordBody(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) {
    throw new BadRequestException("A JSON object body is required.");
  }
  return value as Record<string, unknown>;
}

function optionalTitle(body: Record<string, unknown>): string | undefined {
  if (body.title === undefined) return undefined;
  if (typeof body.title !== "string") throw new BadRequestException("Conversation title must be text.");
  return body.title;
}

function optionalProductId(body: Record<string, unknown>) {
  if (body.productId === undefined) return undefined;
  if (!isAgentProductProfileId(body.productId)) throw new BadRequestException("The selected ULMS AI product is not registered.");
  return body.productId;
}

function productFilter(value?: string): AgentProductProfileId | "general" | undefined {
  if (value === undefined) return undefined;
  if (value === "general") return "general";
  if (!isAgentProductProfileId(value)) throw new BadRequestException("The selected ULMS AI product is not registered.");
  return value;
}

function requiredContent(body: Record<string, unknown>): string {
  if (typeof body.content !== "string") throw new BadRequestException("Message content must be text.");
  return body.content;
}

function pageSize(value?: string): number | undefined {
  if (value === undefined) return undefined;
  if (!/^[1-9]\d{0,2}$/.test(value)) throw new BadRequestException("Limit must be a positive integer.");
  return Number(value);
}

@ApiTags("agent")
@Controller("agent/conversations")
export class AgentController {
  constructor(private readonly conversations: AgentConversationService) {}

  @Get()
  @ApiOperation({ summary: "List the authenticated subject's tenant-scoped agent conversations" })
  list(@Query("limit") limit?: string, @Query("productId") productId?: string) {
    return this.conversations.listConversations(pageSize(limit), productFilter(productId));
  }

  @Post()
  @ApiOperation({ summary: "Create a tenant-scoped agent conversation" })
  create(@Body() body: unknown) {
    const input = recordBody(body);
    return this.conversations.createConversation(optionalTitle(input), optionalProductId(input));
  }

  @Get(":conversationId")
  @ApiOperation({ summary: "Read an owned agent conversation" })
  get(@Param("conversationId") conversationId: string) {
    return this.conversations.getConversation(conversationId);
  }

  @Get(":conversationId/messages")
  @ApiOperation({ summary: "List messages in an owned agent conversation" })
  messages(@Param("conversationId") conversationId: string, @Query("limit") limit?: string) {
    return this.conversations.listMessages(conversationId, pageSize(limit));
  }

  @Sse(":conversationId/events")
  @ApiOperation({ summary: "Stream and replay newly persisted messages for an owned conversation" })
  events(@Param("conversationId") conversationId: string, @Query("after") after?: string): import("rxjs").Observable<MessageEvent> {
    return this.conversations.streamMessages(conversationId, after);
  }

  @Post(":conversationId/messages/:messageId/cancel")
  @ApiOperation({ summary: "Cancel a pending or running message owned by the authenticated subject" })
  cancel(@Param("conversationId") conversationId: string, @Param("messageId") messageId: string) {
    return this.conversations.cancelMessage(conversationId, messageId);
  }

  @Post(":conversationId/messages")
  @ApiOperation({ summary: "Persist a user message and atomically publish its agent event" })
  submit(@Param("conversationId") conversationId: string, @Body() body: unknown) {
    return this.conversations.submitMessage(conversationId, requiredContent(recordBody(body)));
  }
}
