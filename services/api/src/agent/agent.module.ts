import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { AcademicModule } from "../academic/academic.module";
import { AdmissionsModule } from "../admissions/admissions.module";
import { LearningModule } from "../learning/learning.module";
import { LibraryModule } from "../library/library.module";
import { AcademicOrganizationModule } from "../academic/academic-organization.module";
import { AgentModelModule } from "./agent-model.module";
import { AgentController } from "./agent.controller";
import { AgentProductsController } from "./agent-products.controller";
import { AgentToolController } from "./agent-tool.controller";
import { AgentConversationService } from "./agent-conversation.service";
import { AgentToolRegistryService } from "./agent-tool-registry.service";
import { AgentApprovalController } from "./agent-approval.controller";
import { AgentApprovalService } from "./agent-approval.service";
import { AgentMemoryController } from "./agent-memory.controller";
import { AgentMemoryService } from "./agent-memory.service";
import { AgentUsageController } from "./agent-usage.controller";
import { AgentModelStatusController } from "./agent-model-status.controller";

@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule, AgentModelModule, AcademicModule, AcademicOrganizationModule, AdmissionsModule, LearningModule, LibraryModule],
  controllers: [AgentController, AgentProductsController, AgentToolController, AgentApprovalController, AgentMemoryController, AgentUsageController, AgentModelStatusController],
  providers: [AgentConversationService, AgentToolRegistryService, AgentApprovalService, AgentMemoryService],
  exports: [AgentConversationService, AgentToolRegistryService, AgentApprovalService, AgentMemoryService]
})
export class AgentModule {}
