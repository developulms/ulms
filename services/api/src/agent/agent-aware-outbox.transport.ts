import { Injectable } from "@nestjs/common";
import { OutboxEvent, OutboxTransport } from "../events/outbox.types";
import { WebhookOutboxTransport } from "../events/webhook-outbox.transport";
import { AgentExecutionService } from "./agent-execution.service";

@Injectable()
export class AgentAwareOutboxTransport implements OutboxTransport {
  constructor(
    private readonly agent: AgentExecutionService,
    private readonly webhook: WebhookOutboxTransport
  ) {}

  async publish(event: Readonly<OutboxEvent>): Promise<void> {
    if (event.eventType === "agent.conversation.created") return;
    if (event.eventType === "agent.message.received") {
      await this.agent.process(event);
      return;
    }
    await this.webhook.publish(event);
  }
}
