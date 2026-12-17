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

@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule, AgentModelModule, AcademicModule],
  controllers: [AgentController, AgentToolController, AgentApprovalController],
  providers: [AgentConversationService, AgentToolRegistryService, AgentApprovalService],
  exports: [AgentConversationService, AgentToolRegistryService, AgentApprovalService]
})
export class AgentModule {}
