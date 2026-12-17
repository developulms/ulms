import { Module } from "@nestjs/common";
import { SystemWorkerModule } from "../system-workers/system-worker.module";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { AgentModelModule } from "./agent-model.module";
import { AgentWorkerMongoModule } from "./agent-worker-mongo.module";
import { AgentExecutionService } from "./agent-execution.service";
import { AgentToolExecutionClient } from "./agent-tool-execution.client";

@Module({
  imports: [SystemWorkerModule, AgentModelModule, AgentWorkerMongoModule],
  providers: [TenantContextService, AgentExecutionService, AgentToolExecutionClient],
  exports: [AgentExecutionService, AgentToolExecutionClient]
})
export class AgentExecutionModule {}
