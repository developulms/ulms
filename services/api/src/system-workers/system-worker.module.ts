import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TRUSTED_SYSTEM_WORKER_VERIFIER } from "./system-worker.types";
import { SystemWorkerAuditService } from "./system-worker-audit.service";
import { SystemWorkerContextService } from "./system-worker-context.service";
import { UnconfiguredSystemWorkerCredentialVerifier } from "./unconfigured-system-worker-verifier";

@Module({
  imports: [MongoModule],
  providers: [
    UnconfiguredSystemWorkerCredentialVerifier,
    { provide: TRUSTED_SYSTEM_WORKER_VERIFIER, useExisting: UnconfiguredSystemWorkerCredentialVerifier },
    SystemWorkerContextService,
    SystemWorkerAuditService
  ],
  exports: [SystemWorkerContextService, SystemWorkerAuditService]
})
export class SystemWorkerModule {}
