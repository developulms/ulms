import { Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { ClientSession } from "mongodb";
import { MongoService } from "../database/mongo.service";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { NewOutboxEvent, OutboxEvent } from "./outbox.types";

@Injectable()
export class OutboxWriter {
  constructor(
    private readonly mongo: MongoService,
    private readonly tenantContext: TenantContextService
  ) {}

  async append(event: NewOutboxEvent, session: ClientSession): Promise<string> {
    if (!session || session.hasEnded || !session.inTransaction()) {
      throw new Error("A live MongoDB transaction session is required to append an outbox event.");
    }
    if (!/^[a-z][a-z0-9_.-]{2,127}$/.test(event.eventType)) {
      throw new Error("Invalid outbox event type.");
    }
    if (!Number.isInteger(event.schemaVersion) || event.schemaVersion < 1) {
      throw new Error("Outbox schemaVersion must be a positive integer.");
    }
    if (!event.aggregateType.trim() || !event.aggregateId.trim()) {
      throw new Error("Outbox aggregate type and identifier are required.");
    }

    if (Buffer.byteLength(JSON.stringify(event.payload) ?? "", "utf8") > 256 * 1024) {
      throw new Error("Outbox payload exceeds the 256 KiB ULMS event limit.");
    }

    const tenantId = this.tenantContext.tenantId;
    const eventId = randomUUID();
    const now = new Date();
    const record: OutboxEvent = {
      _id: eventId,
      tenantId,
      eventType: event.eventType,
      schemaVersion: event.schemaVersion,
      aggregateType: event.aggregateType,
      aggregateId: event.aggregateId,
      payload: event.payload,
      status: "pending",
      attempts: 0,
      occurredAt: now,
      availableAt: now,
      updatedAt: now
    };

    await this.mongo.db.collection<OutboxEvent>("outbox_events").insertOne(record, { session });
    return eventId;
  }
}
