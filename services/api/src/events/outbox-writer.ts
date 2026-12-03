import { Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { ClientSession, Document } from "mongodb";
import { MongoService } from "../database/mongo.service";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { NewOutboxEvent, OutboxEvent } from "./outbox.types";

const MAX_PAYLOAD_BYTES = 256 * 1024;
const MAX_PAYLOAD_DEPTH = 32;
const MAX_PAYLOAD_NODES = 10_000;
const BLOCKED_KEYS = new Set(["__proto__", "prototype", "constructor"]);

function snapshotJsonDocument(input: unknown): Document {
  let nodes = 0;
  const ancestors = new WeakSet<object>();

  const clone = (value: unknown, depth: number): unknown => {
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES || depth > MAX_PAYLOAD_DEPTH) {
      throw new Error("Outbox payload exceeds the ULMS structural limits.");
    }

    if (value === null || typeof value === "string" || typeof value === "boolean") {
      return value;
    }
    if (typeof value === "number") {
      if (!Number.isFinite(value)) throw new Error("Outbox payload numbers must be finite.");
      return value;
    }
    if (typeof value !== "object") {
      throw new Error("Outbox payload must contain only JSON-compatible values.");
    }

    if (ancestors.has(value)) throw new Error("Outbox payload must not contain cycles.");
    ancestors.add(value);

    try {
      if (Array.isArray(value)) {
        const keys = Reflect.ownKeys(value);
        if (keys.length !== value.length + 1) {
          throw new Error("Outbox payload arrays must be dense and contain no extra properties.");
        }
        const result: unknown[] = [];
        for (let index = 0; index < value.length; index += 1) {
          const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
          if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
            throw new Error("Outbox payload arrays must contain only enumerable data values.");
          }
          result.push(clone(descriptor.value, depth + 1));
        }
        return Object.freeze(result);
      }

      const prototype = Object.getPrototypeOf(value);
      if (prototype !== Object.prototype && prototype !== null) {
        throw new Error("Outbox payload objects must be plain JSON objects.");
      }

      const keys = Reflect.ownKeys(value);
      if (keys.some((key) => typeof key !== "string")) {
        throw new Error("Outbox payload objects must not contain symbol keys.");
      }
      const result: Record<string, unknown> = {};
      for (const key of keys as string[]) {
        const descriptor = Object.getOwnPropertyDescriptor(value, key);
        if (
          !key ||
          key.length > 256 ||
          BLOCKED_KEYS.has(key) ||
          !descriptor ||
          !descriptor.enumerable ||
          !("value" in descriptor)
        ) {
          throw new Error("Outbox payload contains an unsupported object property.");
        }
        result[key] = clone(descriptor.value, depth + 1);
      }
      return Object.freeze(result);
    } finally {
      ancestors.delete(value);
    }
  };

  const snapshot = clone(input, 0);
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) {
    throw new Error("Outbox payload must be a JSON object.");
  }
  const serialized = JSON.stringify(snapshot);
  if (Buffer.byteLength(serialized, "utf8") > MAX_PAYLOAD_BYTES) {
    throw new Error("Outbox payload exceeds the 256 KiB ULMS event limit.");
  }
  return snapshot as Document;
}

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

    const payload = snapshotJsonDocument(event.payload);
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
      payload,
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
