import { Module } from "@nestjs/common";
import { SystemWorkerModule } from "../system-workers/system-worker.module";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { AuthorizationService } from "../authorization/authorization.service";
import { AgentModelModule } from "./agent-model.module";
import { AgentWorkerMongoModule } from "./agent-worker-mongo.module";
import { AgentExecutionService } from "./agent-execution.service";
import { AgentWorkerIdentityService } from "./agent-worker-identity.service";
import { AgentWorkerToolExecutorService } from "./agent-worker-tool-executor.service";
import { AgentWorkerApprovalGateService } from "./agent-worker-approval-gate.service";
import { AgentWorkerMemoryService } from "./agent-worker-memory.service";

@Module({
  imports: [SystemWorkerModule, AgentModelModule, AgentWorkerMongoModule],
  providers: [
    TenantContextService,
    AuthorizationService,
    AgentWorkerIdentityService,
    AgentWorkerToolExecutorService,
    AgentWorkerApprovalGateService,
    AgentWorkerMemoryService,
    AgentExecutionService
  ],
  exports: [AgentExecutionService]
})
export class AgentExecutionModule {}
