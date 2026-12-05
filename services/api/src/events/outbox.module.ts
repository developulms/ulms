import { Global, Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { SystemWorkerModule } from "../system-workers/system-worker.module";
import { OutboxDispatcher } from "./outbox.dispatcher";
import { OutboxRepository } from "./outbox.repository";
import { OutboxWriter } from "./outbox-writer";
import { OutboxWorkerService } from "./outbox-worker.service";
import { OUTBOX_TRANSPORT } from "./outbox.types";
import { UnconfiguredOutboxTransport } from "./unconfigured-outbox-transport";

@Global()
@Module({
  imports: [MongoModule, TenantContextModule, SystemWorkerModule],
  providers: [
    OutboxWriter,
    OutboxRepository,
    OutboxDispatcher,
    OutboxWorkerService,
    UnconfiguredOutboxTransport,
    { provide: OUTBOX_TRANSPORT, useExisting: UnconfiguredOutboxTransport }
  ],
  // Only the credential-gated worker boundary is exported; the raw dispatcher
  // and repository remain private to this module.
  exports: [OutboxWriter, OutboxWorkerService]
})
export class OutboxModule {}
