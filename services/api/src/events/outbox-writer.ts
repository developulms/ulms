import { Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { types as utilTypes } from "node:util";
import { ClientSession, Document } from "mongodb";
import { TenantContextService } from "../tenancy/tenant-context.service";
import { TenantMongoCollectionFactory } from "../tenancy/tenant-mongo-collection.factory";
import { NewOutboxEvent, OutboxEvent } from "./outbox.types";
import { TenantActivityEvent } from "../activity/activity.types";

const MAX_PAYLOAD_BYTES = 256 * 1024;
const MAX_PAYLOAD_DEPTH = 32;
const MAX_PAYLOAD_NODES = 10_000;
const MAX_AGGREGATE_TYPE_LENGTH = 128;
const MAX_AGGREGATE_ID_LENGTH = 256;
const BLOCKED_KEYS = new Set(["__proto__", "prototype", "constructor"]);

function snapshotOutboxEvent(input: unknown): NewOutboxEvent {
  if (!input || typeof input !== "object" || utilTypes.isProxy(input) || Array.isArray(input)) {
    throw new Error("Outbox event must be an ordinary data record.");
  }
  try {
    const prototype = Object.getPrototypeOf(input);
    if (prototype !== Object.prototype && prototype !== null) throw new Error();
    const allowed = new Set(["eventType", "schemaVersion", "aggregateType", "aggregateId", "payload"]);
    const keys = Reflect.ownKeys(input);
    if (keys.length !== allowed.size || keys.some((key) => typeof key !== "string" || !allowed.has(key))) {
      throw new Error();
    }
    const values: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const key of keys as string[]) {
      const descriptor = Object.getOwnPropertyDescriptor(input, key);
      if (!descriptor || descriptor.enumerable !== true || !("value" in descriptor)) throw new Error();
      values[key] = descriptor.value;
    }
    return values as unknown as NewOutboxEvent;
  } catch {
    throw new Error("Outbox event must contain only own enumerable data properties.");
  }
}

function snapshotJsonDocument(input: unknown): Document {
  let nodes = 0;
  let serializedBytes = 0;
  const ancestors = new WeakSet<object>();

  const account = (serialized: string): void => {
    serializedBytes += Buffer.byteLength(serialized, "utf8");
    if (serializedBytes > MAX_PAYLOAD_BYTES) {
      throw new Error("Outbox payload exceeds the 256 KiB ULMS event limit.");
    }
  };

  const clone = (value: unknown, depth: number): unknown => {
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES || depth > MAX_PAYLOAD_DEPTH) {
      throw new Error("Outbox payload exceeds the ULMS structural limits.");
    }

    if (value === null || typeof value === "boolean") {
      account(JSON.stringify(value));
      return value;
    }
    if (typeof value === "string") {
      // Bound before JSON.stringify so hostile control characters cannot force
      // an unbounded temporary escaped string allocation.
      if (value.length > MAX_PAYLOAD_BYTES) {
        throw new Error("Outbox payload exceeds the 256 KiB ULMS event limit.");
      }
      account(JSON.stringify(value));
      return value;
    }
    if (typeof value === "number") {
      if (!Number.isFinite(value)) throw new Error("Outbox payload numbers must be finite.");
      account(JSON.stringify(value));
      return value;
    }
    if (typeof value !== "object") throw new Error("Outbox payload must contain only JSON-compatible values.");
    if (utilTypes.isProxy(value)) throw new Error("Outbox payload must not contain Proxy-backed values.");
    if (ancestors.has(value)) throw new Error("Outbox payload must not contain cycles.");
    ancestors.add(value);

    try {
      if (Array.isArray(value)) {
        if (Object.getPrototypeOf(value) !== Array.prototype) {
          throw new Error("Outbox payload arrays must use the native Array prototype.");
        }
        const keys = Reflect.ownKeys(value);
        if (keys.length !== value.length + 1) {
          throw new Error("Outbox payload arrays must be dense and contain no extra properties.");
        }
        account("[");
        const result: unknown[] = [];
        for (let index = 0; index < value.length; index += 1) {
          if (index > 0) account(",");
          const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
          if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
            throw new Error("Outbox payload arrays must contain only enumerable data values.");
          }
          result.push(clone(descriptor.value, depth + 1));
        }
        account("]");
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
      account("{");
      const result: Record<string, unknown> = {};
      for (let index = 0; index < keys.length; index += 1) {
        const key = (keys as string[])[index];
        if (index > 0) account(",");
        const descriptor = Object.getOwnPropertyDescriptor(value, key);
        if (!key || key.length > 256 || BLOCKED_KEYS.has(key) || !descriptor ||
          !descriptor.enumerable || !("value" in descriptor)) {
          throw new Error("Outbox payload contains an unsupported object property.");
        }
        account(JSON.stringify(key) + ":");
        result[key] = clone(descriptor.value, depth + 1);
      }
      account("}");
      return Object.freeze(result);
    } finally {
      ancestors.delete(value);
    }
  };

  const snapshot = clone(input, 0);
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) {
    throw new Error("Outbox payload must be a JSON object.");
  }
  return snapshot as Document;
}

@Injectable()
export class OutboxWriter {
  constructor(
    private readonly tenantContext: TenantContextService,
    private readonly collections: TenantMongoCollectionFactory
  ) {}

  async append(event: NewOutboxEvent, session: ClientSession): Promise<string> {
    if (!session || session.hasEnded || !session.inTransaction()) {
      throw new Error("A live MongoDB transaction session is required to append an outbox source.");
    }
    const source = snapshotOutboxEvent(event);
    if (!/^[a-z][a-z0-9_.-]{2,127}$/.test(source.eventType)) {
      throw new Error("Invalid outbox event type.");
    }
    if (!Number.isInteger(source.schemaVersion) || source.schemaVersion < 1) {
      throw new Error("Outbox schemaVersion must be a positive integer.");
    }
    if (
      typeof source.aggregateType !== "string" ||
      source.aggregateType.length === 0 ||
      source.aggregateType.length > MAX_AGGREGATE_TYPE_LENGTH ||
      source.aggregateType !== source.aggregateType.trim()
    ) {
      throw new Error("Outbox aggregate type must be a non-empty, trimmed string of at most 128 characters.");
    }
    if (
      typeof source.aggregateId !== "string" ||
      source.aggregateId.length === 0 ||
      source.aggregateId.length > MAX_AGGREGATE_ID_LENGTH ||
      source.aggregateId !== source.aggregateId.trim()
    ) {
      throw new Error("Outbox aggregate identifier must be a non-empty, trimmed string of at most 256 characters.");
    }

    const payload = snapshotJsonDocument(source.payload);
    const tenantId = this.tenantContext.tenantId;
    const eventId = randomUUID();
    const now = new Date();
    const record: OutboxEvent = {
      _id: eventId,
      tenantId,
      eventType: source.eventType,
      schemaVersion: source.schemaVersion,
      aggregateType: source.aggregateType,
      aggregateId: source.aggregateId,
      payload,
      status: "pending",
      attempts: 0,
      occurredAt: now,
      availableAt: now,
      updatedAt: now
    };

    const activity: TenantActivityEvent = {
      _id: eventId,
      tenantId,
      subjectId: this.tenantContext.require().subjectId,
      eventType: source.eventType,
      aggregateType: source.aggregateType,
      aggregateId: source.aggregateId,
      occurredAt: now
    };
    await this.collections.forCollection<TenantActivityEvent>("tenant_activity_events").insertOne(activity, session);
    await this.collections.forCollection<OutboxEvent>("outbox_events").insertOne(record, session);
    return eventId;
  }
}
