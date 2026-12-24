import { Injectable } from "@nestjs/common";
import { OutboxEvent, OutboxTransport } from "../events/outbox.types";
import { WebhookOutboxTransport } from "../events/webhook-outbox.transport";
import { AgentExecutionService } from "./agent-execution.service";
import { SystemWorkerContextService } from "../system-workers/system-worker-context.service";

@Injectable()
export class AgentAwareOutboxTransport implements OutboxTransport {
  constructor(
    private readonly agent: AgentExecutionService,
    private readonly webhook: WebhookOutboxTransport,
    private readonly workerContext: SystemWorkerContextService
  ) {}

  async publish(event: Readonly<OutboxEvent>): Promise<void> {
    this.workerContext.require();
    this.workerContext.assertPermission("outbox.dispatch");
    this.workerContext.assertPermission("audit.write");
    if (event.eventType === "agent.conversation.created") return;
    if (event.eventType === "agent.message.received") {
      this.workerContext.assertPermission("agent.execute");
      await this.agent.process(event);
      return;
    }
    await this.webhook.publish(event);
  }
}
