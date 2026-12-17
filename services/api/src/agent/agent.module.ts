import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { AcademicModule } from "../academic/academic.module";
import { AgentModelModule } from "./agent-model.module";
import { AgentController } from "./agent.controller";
import { AgentToolController } from "./agent-tool.controller";
import { AgentInternalToolController } from "./agent-internal-tool.controller";
import { AgentConversationService } from "./agent-conversation.service";
import { AgentToolRegistryService } from "./agent-tool-registry.service";
import { AgentInternalToolService } from "./agent-internal-tool.service";

@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule, AgentModelModule, AcademicModule],
  controllers: [AgentController, AgentToolController, AgentInternalToolController],
  providers: [AgentConversationService, AgentToolRegistryService, AgentInternalToolService],
  exports: [AgentConversationService, AgentToolRegistryService]
})
export class AgentModule {}
