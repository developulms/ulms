import { BadRequestException, Body, Controller, Delete, Get, Param, Post, Put, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AgentConversationService } from "./agent-conversation.service";
import { AgentMemoryService } from "./agent-memory.service";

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
  constructor(
    private readonly conversations: AgentConversationService,
    private readonly memory: AgentMemoryService
  ) {}

  @Get("/memory")
  @ApiOperation({ summary: "Read the authenticated subject's opt-in agent memory state" })
  memoryState() {
    return this.memory.getState();
  }

  @Put("/memory/preference")
  @ApiOperation({ summary: "Enable or disable tenant-scoped saved agent memory" })
  setMemoryPreference(@Body() body: unknown) {
    const value = recordBody(body).enabled;
    if (typeof value !== "boolean") throw new BadRequestException("Memory enabled must be a boolean.");
    return this.memory.setEnabled(value);
  }

  @Post("/memory")
  @ApiOperation({ summary: "Save an explicit user-approved agent memory entry" })
  addMemory(@Body() body: unknown) {
    const record = recordBody(body);
    if (typeof record.content !== "string") throw new BadRequestException("Memory content must be text.");
    const category = record.category === undefined ? "other" : record.category;
    if (typeof category !== "string") throw new BadRequestException("Memory category must be text.");
    return this.memory.add(record.content, category as "preference" | "profile" | "project" | "other");
  }

  @Delete("/memory")
  @ApiOperation({ summary: "Delete all saved agent memories for the authenticated subject" })
  clearMemory() {
    return this.memory.clear();
  }

  @Delete("/memory/:memoryId")
  @ApiOperation({ summary: "Delete one saved agent memory owned by the authenticated subject" })
  removeMemory(@Param("memoryId") memoryId: string) {
    return this.memory.remove(memoryId);
  }

  @Get()
  @ApiOperation({ summary: "List the authenticated subject's tenant-scoped agent conversations" })
  list(@Query("limit") limit?: string) {
    return this.conversations.listConversations(pageSize(limit));
  }

  @Post()
  @ApiOperation({ summary: "Create a tenant-scoped agent conversation" })
  create(@Body() body: unknown) {
    return this.conversations.createConversation(optionalTitle(recordBody(body)));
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
