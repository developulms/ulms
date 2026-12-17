import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { AcademicModule } from "../academic/academic.module";
import { AgentModelModule } from "./agent-model.module";
import { AgentController } from "./agent.controller";
import { AgentToolController } from "./agent-tool.controller";
import { AgentConversationService } from "./agent-conversation.service";
import { AgentToolRegistryService } from "./agent-tool-registry.service";
import { AgentApprovalController } from "./agent-approval.controller";
import { AgentApprovalService } from "./agent-approval.service";
import { AgentMemoryController } from "./agent-memory.controller";
import { AgentUsageController } from "./agent-usage.controller";
import { AgentMemoryService } from "./agent-memory.service";
import { AgentUsageService } from "./agent-usage.service";

@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule, AgentModelModule, AcademicModule],
  controllers: [AgentController, AgentToolController, AgentApprovalController, AgentMemoryController, AgentUsageController],
  providers: [AgentConversationService, AgentToolRegistryService, AgentApprovalService, AgentMemoryService, AgentUsageService],
  exports: [AgentConversationService, AgentToolRegistryService, AgentApprovalService, AgentMemoryService, AgentUsageService]
})
export class AgentModule {}
