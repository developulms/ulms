import { Global, Module } from "@nestjs/common";
import { MongoModule } from "../database/mongo.module";
import { TenantContextModule } from "../tenancy/tenant-context.module";
import { OutboxDispatcher } from "./outbox.dispatcher";
import { OutboxRepository } from "./outbox.repository";
import { OutboxWriter } from "./outbox-writer";
import { OUTBOX_TRANSPORT } from "./outbox.types";
import { UnconfiguredOutboxTransport } from "./unconfigured-outbox-transport";

@Global()
@Module({
  imports: [MongoModule, TenantContextModule],
  providers: [
    OutboxWriter,
    OutboxRepository,
    OutboxDispatcher,
    UnconfiguredOutboxTransport,
    { provide: OUTBOX_TRANSPORT, useExisting: UnconfiguredOutboxTransport }
  ],
  // Dispatch remains module-private until a dedicated authenticated system-worker
  // execution identity, authorization policy and audit lifecycle are implemented.
  exports: [OutboxWriter]
})
export class OutboxModule {}
