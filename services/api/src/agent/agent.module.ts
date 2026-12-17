import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { AcademicModule } from "../academic/academic.module";
import { AgentModelModule } from "./agent-model.module";
import { AgentController } from "./agent.controller";
import { AgentMemoryController } from "./agent-memory.controller";
import { AgentToolController } from "./agent-tool.controller";
import { AgentConversationService } from "./agent-conversation.service";
import { AgentMemoryService } from "./agent-memory.service";
import { AgentToolRegistryService } from "./agent-tool-registry.service";

@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule, AgentModelModule, AcademicModule],
  controllers: [AgentController, AgentToolController, AgentMemoryController],
  providers: [AgentConversationService, AgentToolRegistryService, AgentMemoryService],
  exports: [AgentConversationService, AgentToolRegistryService, AgentMemoryService]
})
export class AgentModule {}
