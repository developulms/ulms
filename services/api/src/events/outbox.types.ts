import { Document } from "mongodb";

export type OutboxStatus = "pending" | "processing" | "retry" | "published" | "dead-letter";

export interface NewOutboxEvent {
  readonly eventType: string;
  readonly schemaVersion: number;
  readonly aggregateType: string;
  readonly aggregateId: string;
  readonly payload: Document;
}

export interface OutboxEvent extends Document {
  _id: string;
  tenantId: string;
  eventType: string;
  schemaVersion: number;
  aggregateType: string;
  aggregateId: string;
  payload: Document;
  status: OutboxStatus;
  attempts: number;
  occurredAt: Date;
  availableAt: Date;
  updatedAt: Date;
  publishedAt?: Date;
  leaseOwner?: string;
  leaseUntil?: Date;
  lastError?: string;
}

export interface OutboxTransport {
  publish(event: Readonly<OutboxEvent>): Promise<void>;
}

export const OUTBOX_TRANSPORT = Symbol("ULMS_OUTBOX_TRANSPORT");
