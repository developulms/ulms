import { BadRequestException, Body, Controller, Delete, Get, Param, Post } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AgentMemoryService } from "./agent-memory.service";

function bodyRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) {
    throw new BadRequestException("A JSON object body is required.");
  }
  return value as Record<string, unknown>;
}

@ApiTags("agent-memory")
@Controller("agent/memories")
export class AgentMemoryController {
  constructor(private readonly memories: AgentMemoryService) {}

  @Get()
  @ApiOperation({ summary: "List the authenticated user's explicit, tenant-scoped saved memories" })
  list() {
    return this.memories.list();
  }

  @Post()
  @ApiOperation({ summary: "Explicitly save a bounded preference or project context for the Chat Agent" })
  create(@Body() body: unknown) {
    const value = bodyRecord(body);
    return this.memories.create({
      title: value.title,
      content: value.content,
      category: value.category,
      sourceConversationId: value.sourceConversationId
    });
  }

  @Delete(":memoryId")
  @ApiOperation({ summary: "Delete one saved memory owned by the authenticated subject" })
  delete(@Param("memoryId") memoryId: string) {
    return this.memories.delete(memoryId);
  }
}
