import { Inject, Injectable, Logger } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { OutboxRepository } from "./outbox.repository";
import { OUTBOX_TRANSPORT, OutboxTransport } from "./outbox.types";

@Injectable()
export class OutboxDispatcher {
  private readonly logger = new Logger(OutboxDispatcher.name);

  constructor(
    private readonly repository: OutboxRepository,
    @Inject(OUTBOX_TRANSPORT) private readonly transport: OutboxTransport
  ) {}

  async dispatchBatch(limit = 25): Promise<{ claimed: number; published: number; retried: number; deadLettered: number }> {
    const ownerId = randomUUID();
    const events = await this.repository.claimBatch(ownerId, limit);
    let published = 0;
    let retried = 0;
    let deadLettered = 0;

    for (const event of events) {
      try {
        await this.transport.publish(event);
        await this.repository.markPublished(event._id, ownerId);
        published += 1;
      } catch (error) {
        const result = await this.repository.markFailed(event, ownerId, error);
        if (result === "retry") retried += 1;
        else deadLettered += 1;
        this.logger.warn(`Outbox event ${event._id} was not published; status=${result}.`);
      }
    }

    return { claimed: events.length, published, retried, deadLettered };
  }
}
