import { Module } from "@nestjs/common";
import { SystemWorkerMongoModule } from "./system-worker-mongo.module";
import { SystemWorkerMongoService } from "./system-worker-mongo.service";
import { MongoSystemWorkerCredentialVerifier, systemWorkerVerifierOptionsFromEnvironment } from "./mongo-system-worker-credential-verifier";
import { TRUSTED_SYSTEM_WORKER_VERIFIER } from "./system-worker.types";
import { SystemWorkerAuditService } from "./system-worker-audit.service";
import { SystemWorkerContextService } from "./system-worker-context.service";
import { UnconfiguredSystemWorkerCredentialVerifier } from "./unconfigured-system-worker-verifier";

@Module({
  imports: [SystemWorkerMongoModule],
  providers: [
    UnconfiguredSystemWorkerCredentialVerifier,
    {
      provide: TRUSTED_SYSTEM_WORKER_VERIFIER,
      useFactory: (mongo: SystemWorkerMongoService) => {
        const options = systemWorkerVerifierOptionsFromEnvironment();
        return options
          ? new MongoSystemWorkerCredentialVerifier(options, mongo)
          : new UnconfiguredSystemWorkerCredentialVerifier();
      },
      inject: [SystemWorkerMongoService]
    },
    SystemWorkerContextService,
    SystemWorkerAuditService
  ],
  exports: [SystemWorkerContextService, SystemWorkerAuditService]
})
export class SystemWorkerModule {}
