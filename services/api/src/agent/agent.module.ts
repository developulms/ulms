import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxModule } from "../events/outbox.module";
import { AgentModelModule } from "./agent-model.module";
import { AgentController } from "./agent.controller";
import { AgentConversationService } from "./agent-conversation.service";

@Module({
  imports: [MongoModule, TenantContextModule, OutboxModule, AgentModelModule],
  controllers: [AgentController],
  providers: [AgentConversationService],
  exports: [AgentConversationService]
})
export class AgentModule {}
