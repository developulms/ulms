import { Module } from "@nestjs/common";
import { SystemWorkerModule } from "../system-workers/system-worker.module";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { AgentModelModule } from "./agent-model.module";
import { AgentWorkerMongoModule } from "./agent-worker-mongo.module";
import { AgentExecutionService } from "./agent-execution.service";
import { AgentToolRegistry } from "./agent-tool-registry.service";

@Module({
  imports: [SystemWorkerModule, AgentModelModule, AgentWorkerMongoModule],
  providers: [TenantContextService, AgentExecutionService, AgentToolRegistry],
  exports: [AgentExecutionService, AgentToolRegistry]
})
export class AgentExecutionModule {}
