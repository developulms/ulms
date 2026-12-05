import { Injectable } from "@nestjs/common";
import { SystemWorkerMongoService } from "../system-workers/system-worker-mongo.service";
import { OutboxEvent } from "./outbox.types";

@Injectable()
export class OutboxRepository {
  constructor(private readonly mongo: SystemWorkerMongoService) {}

  async claimNext(ownerId: string, leaseMs = 300_000): Promise<OutboxEvent | null> {
    if (typeof ownerId !== "string" || !ownerId.trim() || ownerId.length > 128 ||
      !Number.isInteger(leaseMs) || leaseMs < 5_000 || leaseMs > 3_600_000) {
      throw new Error("Outbox lease owner and duration are invalid.");
    }

    const now = new Date();
    return this.mongo.db.collection<OutboxEvent>("outbox_events").findOneAndUpdate(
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
  }

  async markPublished(eventId: string, ownerId: string): Promise<void> {
    if (typeof eventId !== "string" || !eventId || typeof ownerId !== "string" || !ownerId) {
      throw new Error("Outbox event and lease identifiers are required.");
    }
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

  async markFailed(event: OutboxEvent, ownerId: string, _error: unknown, maxAttempts = 12): Promise<"retry" | "dead-letter"> {
    if (!event || typeof event._id !== "string" || !event._id ||
      typeof ownerId !== "string" || !ownerId ||
      !Number.isInteger(event.attempts) || event.attempts < 1 ||
      !Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 100) {
      throw new Error("Outbox failure transition parameters are invalid.");
    }
    const deadLetter = event.attempts >= maxAttempts;
    const now = new Date();
    const delayMs = Math.min(60 * 60 * 1000, 1_000 * (2 ** Math.min(event.attempts, 12)));
    // Do not persist provider exception messages: they can contain credentials,
    // connection strings, personal data or remote response bodies.
    const result = await this.mongo.db.collection<OutboxEvent>("outbox_events").updateOne(
      { _id: event._id, status: "processing", leaseOwner: ownerId },
      {
        $set: {
          status: deadLetter ? "dead-letter" : "retry",
          availableAt: deadLetter ? now : new Date(now.getTime() + delayMs),
          lastError: "Event publication failed; sensitive provider details intentionally omitted.",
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
