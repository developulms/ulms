import { BadRequestException, Body, Controller, Delete, Get, Param, Post, Put } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { AgentMemoryService } from "./agent-memory.service";

function recordBody(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) {
    throw new BadRequestException("A JSON object body is required.");
  }
  return value as Record<string, unknown>;
}

@ApiTags("agent-memory")
@Controller("agent/memory")
export class AgentMemoryController {
  constructor(private readonly memory: AgentMemoryService) {}

  @Get()
  @ApiOperation({ summary: "Read the authenticated subject's opt-in agent memory state" })
  state() {
    return this.memory.getState();
  }

  @Put("preference")
  @ApiOperation({ summary: "Enable or disable tenant-scoped saved agent memory" })
  setPreference(@Body() body: unknown) {
    const enabled = recordBody(body).enabled;
    if (typeof enabled !== "boolean") throw new BadRequestException("Memory enabled must be a boolean.");
    return this.memory.setEnabled(enabled);
  }

  @Post()
  @ApiOperation({ summary: "Save an explicit user-approved agent memory entry" })
  add(@Body() body: unknown) {
    const record = recordBody(body);
    if (typeof record.content !== "string") throw new BadRequestException("Memory content must be text.");
    const category = record.category === undefined ? "other" : record.category;
    if (typeof category !== "string") throw new BadRequestException("Memory category must be text.");
    return this.memory.add(record.content, category as "preference" | "profile" | "project" | "other");
  }

  @Delete()
  @ApiOperation({ summary: "Delete all saved agent memories for the authenticated subject" })
  clear() {
    return this.memory.clear();
  }

  @Delete(":memoryId")
  @ApiOperation({ summary: "Delete one saved agent memory owned by the authenticated subject" })
  remove(@Param("memoryId") memoryId: string) {
    return this.memory.remove(memoryId);
  }
}
