import { Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { MongoService } from "../database/mongo.service";
import { MongoSystemWorkerCredentialVerifier, systemWorkerVerifierOptionsFromEnvironment } from "./mongo-system-worker-credential-verifier";
import { TRUSTED_SYSTEM_WORKER_VERIFIER } from "./system-worker.types";
import { SystemWorkerAuditService } from "./system-worker-audit.service";
import { SystemWorkerContextService } from "./system-worker-context.service";
import { UnconfiguredSystemWorkerCredentialVerifier } from "./unconfigured-system-worker-verifier";

@Module({
  imports: [MongoModule],
  providers: [
    UnconfiguredSystemWorkerCredentialVerifier,
    {
      provide: TRUSTED_SYSTEM_WORKER_VERIFIER,
      useFactory: (mongo: MongoService) => {
        const options = systemWorkerVerifierOptionsFromEnvironment();
        return options
          ? new MongoSystemWorkerCredentialVerifier(options, mongo)
          : new UnconfiguredSystemWorkerCredentialVerifier();
      },
      inject: [MongoService]
    },
    SystemWorkerContextService,
    SystemWorkerAuditService
  ],
  exports: [SystemWorkerContextService, SystemWorkerAuditService]
})
export class SystemWorkerModule {}
