import { Injectable } from "@nestjs/common";
import { createHmac } from "node:crypto";
import { OutboxEvent, OutboxTransport } from "./outbox.types";

const MAX_SECRET_LENGTH = 4096;
const MAX_TIMEOUT_MS = 30_000;

function readConfiguration(environment: NodeJS.ProcessEnv): {
  readonly endpoint: string;
  readonly secret: string;
  readonly timeoutMs: number;
} {
  const endpoint = environment.ULMS_OUTBOX_WEBHOOK_URL?.trim();
  const secret = environment.ULMS_OUTBOX_WEBHOOK_SECRET;
  const timeoutMs = Number(environment.ULMS_OUTBOX_WEBHOOK_TIMEOUT_MS ?? 10_000);

  if (!endpoint || endpoint.length > 2048) {
    throw new Error("ULMS_OUTBOX_WEBHOOK_URL must be configured before the worker can start.");
  }
  let parsed: URL;
  try {
    parsed = new URL(endpoint);
  } catch {
    throw new Error("ULMS_OUTBOX_WEBHOOK_URL must be a valid HTTPS URL.");
  }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password ||
      parsed.search || parsed.hash || (parsed.href !== endpoint && parsed.href !== `${endpoint}/`)) {
    throw new Error("ULMS_OUTBOX_WEBHOOK_URL must be a canonical HTTPS URL without credentials, query or fragment.");
  }
  if (typeof secret !== "string" || Buffer.byteLength(secret, "utf8") < 32 ||
      Buffer.byteLength(secret, "utf8") > MAX_SECRET_LENGTH) {
    throw new Error("ULMS_OUTBOX_WEBHOOK_SECRET must contain between 32 and 4096 UTF-8 bytes.");
  }
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > MAX_TIMEOUT_MS) {
    throw new Error("ULMS_OUTBOX_WEBHOOK_TIMEOUT_MS must be an integer between 1000 and 30000.");
  }
  return Object.freeze({ endpoint, secret, timeoutMs });
}

/**
 * HTTPS webhook transport with per-delivery HMAC authentication.
 * Delivery is at-least-once: consumers MUST deduplicate X-ULMS-Event-Id.
 * Endpoint and secret are deployment-controlled configuration, never event data.
 */
@Injectable()
export class WebhookOutboxTransport implements OutboxTransport {
  private get config() { return readConfiguration(process.env); }

  async publish(event: Readonly<OutboxEvent>): Promise<void> {
    if (!event || typeof event._id !== "string" || !event._id ||
        typeof event.eventType !== "string" || !event.eventType ||
        typeof event.tenantId !== "string" || !event.tenantId) {
      throw new Error("Outbox event is missing required delivery identifiers.");
    }

    // Publish only the stable integration contract. Queue/lease lifecycle
    // metadata (status, attempts, availability, lease owner and last error)
    // is internal worker state and must never cross the integration boundary.
    if (!Number.isSafeInteger(event.schemaVersion) || event.schemaVersion < 1 ||
        typeof event.aggregateType !== "string" || !event.aggregateType ||
        typeof event.aggregateId !== "string" || !event.aggregateId ||
        !(event.occurredAt instanceof Date) || !Number.isFinite(event.occurredAt.getTime()) ||
        !event.payload || typeof event.payload !== "object" || Array.isArray(event.payload)) {
      throw new Error("Outbox event is missing valid integration contract fields.");
    }
    const delivery = {
      _id: event._id,
      tenantId: event.tenantId,
      eventType: event.eventType,
      schemaVersion: event.schemaVersion,
      aggregateType: event.aggregateType,
      aggregateId: event.aggregateId,
      payload: event.payload,
      occurredAt: event.occurredAt
    };
    const body = JSON.stringify(delivery);
    if (Buffer.byteLength(body, "utf8") > 300 * 1024) {
      throw new Error("Outbox event exceeds the transport payload limit.");
    }
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const signature = createHmac("sha256", this.config.secret)
      .update(timestamp, "utf8")
      .update(".", "utf8")
      .update(body, "utf8")
      .digest("hex");

    let response: Response;
    try {
      response = await fetch(this.config.endpoint, {
        method: "POST",
        redirect: "error",
        headers: {
          "content-type": "application/json",
          "accept": "application/json",
          "x-ulms-event-id": event._id,
          "x-ulms-event-type": event.eventType,
          "x-ulms-timestamp": timestamp,
          "x-ulms-signature": `sha256=${signature}`
        },
        body,
        signal: AbortSignal.timeout(this.config.timeoutMs)
      });
    } catch {
      throw new Error("ULMS outbox webhook delivery failed or timed out.");
    }
    // Release the response stream on both success and failure so repeated
    // batches cannot accumulate unread response bodies or hold sockets open.
    try {
      await response.body?.cancel();
    } catch {
      // The delivery outcome is determined by the HTTP status, not body cleanup.
    }
    if (!response.ok) {
      throw new Error(`ULMS outbox webhook returned HTTP ${response.status}.`);
    }
  }
}
