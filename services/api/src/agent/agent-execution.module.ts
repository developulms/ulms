import { Module } from "@nestjs/common";
import { SystemWorkerModule } from "../system-workers/system-worker.module";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { AgentModelModule } from "./agent-model.module";
import { AgentWorkerMongoModule } from "./agent-worker-mongo.module";
import { AgentAwareOutboxTransport } from "./agent-aware-outbox.transport";
import { AgentExecutionService } from "./agent-execution.service";

@Module({
  imports: [SystemWorkerModule, AgentModelModule, AgentWorkerMongoModule],
  providers: [TenantContextService, AgentExecutionService, AgentAwareOutboxTransport],
  exports: [AgentAwareOutboxTransport, AgentExecutionService]
})
export class AgentExecutionModule {}
