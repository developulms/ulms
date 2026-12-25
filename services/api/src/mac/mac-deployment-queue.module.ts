import { Module } from "@nestjs/common";
import { SystemWorkerModule } from "../system-workers/system-worker.module";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { MacDeploymentQueueRepository } from "./mac-deployment-queue.repository";

/**
 * Privileged MAC queue boundary. Intentionally independent of AppModule and
 * the API MongoModule: cross-tenant discovery uses only the dedicated
 * SYSTEM_WORKER_MONGODB_URI and per-operation access is tenant-scoped.
 */
@Module({
  imports: [SystemWorkerModule],
  providers: [TenantContextService, MacDeploymentQueueRepository],
  exports: [MacDeploymentQueueRepository]
})
export class MacDeploymentQueueModule {}
