import { Module } from "@nestjs/common";
import { OutboxDispatcher } from "../events/outbox.dispatcher";
import { OutboxRepository } from "../events/outbox.repository";
import { OUTBOX_TRANSPORT } from "../events/outbox.types";
import { WebhookOutboxTransport } from "../events/webhook-outbox.transport";
import { AgentExecutionModule } from "../agent/agent-execution.module";
import { AgentAwareOutboxTransport } from "../agent/agent-aware-outbox.transport";
import { OutboxWorkerService } from "../events/outbox-worker.service";
import { SystemWorkerModule } from "./system-worker.module";

/**
 * Standalone worker dependency graph. Deliberately excludes AppModule,
 * MongoModule, HTTP controllers and tenant request guards. Privileged database
 * outbox/audit access is provided by SystemWorkerMongoModule and agent-record
 * access by AgentWorkerMongoModule, each using a distinct least-privilege URI.
 */
@Module({
  imports: [SystemWorkerModule, AgentExecutionModule],
  providers: [
    OutboxRepository,
    OutboxDispatcher,
    OutboxWorkerService,
    WebhookOutboxTransport,
    AgentAwareOutboxTransport,
    { provide: OUTBOX_TRANSPORT, useExisting: AgentAwareOutboxTransport }
  ]
})
export class OutboxRuntimeModule {}
