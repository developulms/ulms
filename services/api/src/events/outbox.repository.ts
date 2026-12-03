import { Injectable } from "@nestjs/common";
import { MongoService } from "../database/mongo.service";
import { OutboxEvent } from "./outbox.types";

@Injectable()
export class OutboxRepository {
  constructor(private readonly mongo: MongoService) {}

  async claimBatch(ownerId: string, limit = 25, leaseMs = 60_000): Promise<OutboxEvent[]> {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new Error("Outbox batch size must be between 1 and 100.");
    }
    if (!ownerId.trim() || !Number.isInteger(leaseMs) || leaseMs < 5_000) {
      throw new Error("Outbox lease owner and duration are invalid.");
    }

    const collection = this.mongo.db.collection<OutboxEvent>("outbox_events");
    const claimed: OutboxEvent[] = [];
    for (let index = 0; index < limit; index += 1) {
      const now = new Date();
      const event = await collection.findOneAndUpdate(
        {
          availableAt: { $lte: now },
          $or: [
            { status: "pending" },
            { status: "retry" },
            { status: "processing", leaseUntil: { $lt: now } }
          ]
        },
        {
          $set: {
            status: "processing",
            leaseOwner: ownerId,
            leaseUntil: new Date(now.getTime() + leaseMs),
            updatedAt: now
          },
          $inc: { attempts: 1 }
        },
        {
          sort: { availableAt: 1, occurredAt: 1 },
          returnDocument: "after"
        }
      );
      if (!event) break;
      claimed.push(event);
    }
    return claimed;
  }

  async markPublished(eventId: string, ownerId: string): Promise<void> {
    const now = new Date();
    const result = await this.mongo.db.collection<OutboxEvent>("outbox_events").updateOne(
      { _id: eventId, status: "processing", leaseOwner: ownerId },
      {
        $set: { status: "published", publishedAt: now, updatedAt: now },
        $unset: { leaseOwner: "", leaseUntil: "", lastError: "" }
      }
    );
    if (result.modifiedCount !== 1) {
      throw new Error("Outbox event lease was lost before publication could be acknowledged.");
    }
  }

  async markFailed(event: OutboxEvent, ownerId: string, error: unknown, maxAttempts = 12): Promise<"retry" | "dead-letter"> {
    const deadLetter = event.attempts >= maxAttempts;
    const now = new Date();
    const delayMs = Math.min(60 * 60 * 1000, 1_000 * (2 ** Math.min(event.attempts, 12)));
    const message = (error instanceof Error ? error.message : "Unknown event publication failure").slice(0, 1000);
    const result = await this.mongo.db.collection<OutboxEvent>("outbox_events").updateOne(
      { _id: event._id, status: "processing", leaseOwner: ownerId },
      {
        $set: {
          status: deadLetter ? "dead-letter" : "retry",
          availableAt: deadLetter ? now : new Date(now.getTime() + delayMs),
          lastError: message,
          updatedAt: now
        },
        $unset: { leaseOwner: "", leaseUntil: "" }
      }
    );
    if (result.modifiedCount !== 1) {
      throw new Error("Outbox event lease was lost before failure could be recorded.");
    }
    return deadLetter ? "dead-letter" : "retry";
  }
}
