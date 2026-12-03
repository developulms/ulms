import { Injectable } from "@nestjs/common";
import { OutboxEvent, OutboxTransport } from "./outbox.types";

@Injectable()
export class UnconfiguredOutboxTransport implements OutboxTransport {
  async publish(_event: Readonly<OutboxEvent>): Promise<void> {
    throw new Error("No ULMS outbox transport has been configured.");
  }
}
