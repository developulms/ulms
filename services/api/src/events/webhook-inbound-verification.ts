import { createHmac, timingSafeEqual } from "node:crypto";
import { TextDecoder } from "node:util";

export type InboundWebhookHeaders = Readonly<Record<string, string | readonly string[] | undefined>>;
export type VerifiedInboundWebhook = Readonly<{
  eventId: string;
  eventType: string;
  tenantId: string;
  schemaVersion: number;
  aggregateType: string;
  aggregateId: string;
  payload: Readonly<Record<string, unknown>>;
  occurredAt: string;
}>;

const MAX_BODY_BYTES = 300 * 1024;
const MAX_JSON_DEPTH = 32;
const MAX_COLLECTION_ITEMS = 10_000;
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const SIGNATURE = /^sha256=([a-f0-9]{64})$/;
const EVENT_TYPE = /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+){1,7}$/;

function readHeader(headers: InboundWebhookHeaders, name: string): string {
  const keys = Object.keys(headers).filter(candidate => candidate.toLowerCase() === name);
  const value = keys.length === 1 ? headers[keys[0]] : undefined;
  if (typeof value !== "string" || value.length === 0 || value.length > 256 ||
      /[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error("Inbound webhook authentication headers are missing or ambiguous.");
  }
  return value;
}
function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function validateJsonShape(value: unknown, depth = 0): void {
  if (depth > MAX_JSON_DEPTH) throw new Error("Webhook payload nesting exceeds the permitted depth.");
  if (value === null || typeof value === "string" || typeof value === "boolean") return;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("Webhook payload contains a non-finite number.");
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_COLLECTION_ITEMS) throw new Error("Webhook payload collection exceeds the permitted size.");
    for (const item of value) validateJsonShape(item, depth + 1);
    return;
  }
  if (!isPlainRecord(value) || Object.keys(value).length > MAX_COLLECTION_ITEMS) {
    throw new Error("Webhook payload contains an unsupported JSON value.");
  }
  for (const item of Object.values(value)) validateJsonShape(item, depth + 1);
}
function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    for (const item of Object.values(value as Record<string, unknown>)) deepFreeze(item);
    Object.freeze(value);
  }
  return value;
}

/**
 * Authenticates provider webhooks over exact raw request bytes.
 * Call before JSON parsing. The caller must persist eventId idempotently and
 * bind the signed tenantId to trusted provider configuration before processing.
 */
export function verifyInboundWebhook(
  rawBody: Buffer | Uint8Array | string,
  headers: InboundWebhookHeaders,
  secret: string,
  nowMs = Date.now(),
  maxClockSkewSeconds = 300
): VerifiedInboundWebhook {
  const secretBytes = typeof secret === "string" ? Buffer.byteLength(secret, "utf8") : 0;
  if (typeof secret !== "string" || secretBytes < 32 || secretBytes > 4096) {
    throw new Error("Webhook verification secret must contain between 32 and 4096 UTF-8 bytes.");
  }
  if (!Number.isSafeInteger(nowMs) || !Number.isSafeInteger(maxClockSkewSeconds) ||
      maxClockSkewSeconds < 1 || maxClockSkewSeconds > 900) {
    throw new Error("Webhook verification clock settings are invalid.");
  }

  const body = typeof rawBody === "string" ? Buffer.from(rawBody, "utf8") : Buffer.from(rawBody);
  if (body.byteLength === 0 || body.byteLength > MAX_BODY_BYTES) {
    throw new Error("Inbound webhook body is empty or exceeds the 300 KiB limit.");
  }

  const timestamp = readHeader(headers, "x-ulms-timestamp");
  if (!/^(0|[1-9][0-9]{0,11})$/.test(timestamp)) throw new Error("Webhook timestamp is malformed.");
  const timestampSeconds = Number(timestamp);
  if (!Number.isSafeInteger(timestampSeconds) ||
      Math.abs(Math.floor(nowMs / 1000) - timestampSeconds) > maxClockSkewSeconds) {
    throw new Error("Webhook timestamp is outside the permitted replay window.");
  }

  const signature = readHeader(headers, "x-ulms-signature").match(SIGNATURE);
  if (!signature) throw new Error("Webhook signature is malformed.");
  const expected = createHmac("sha256", secret)
    .update(timestamp, "utf8").update(".", "utf8").update(body).digest();
  const supplied = Buffer.from(signature[1], "hex");
  if (supplied.byteLength !== expected.byteLength || !timingSafeEqual(supplied, expected)) {
    throw new Error("Webhook signature verification failed.");
  }

  let decoded: unknown;
  try {
    decoded = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body));
  } catch {
    throw new Error("Authenticated webhook body is not valid UTF-8 JSON.");
  }
  if (!isPlainRecord(decoded)) throw new Error("Authenticated webhook envelope must be a JSON object.");
  const allowed = new Set(["_id", "tenantId", "eventType", "schemaVersion", "aggregateType", "aggregateId", "payload", "occurredAt"]);
  if (Object.keys(decoded).some(key => !allowed.has(key))) {
    throw new Error("Webhook envelope contains unsupported fields.");
  }

  const eventId = readHeader(headers, "x-ulms-event-id");
  const eventType = readHeader(headers, "x-ulms-event-type");
  if (!IDENTIFIER.test(eventId) || !EVENT_TYPE.test(eventType) ||
      decoded._id !== eventId || decoded.eventType !== eventType ||
      typeof decoded.tenantId !== "string" || !IDENTIFIER.test(decoded.tenantId) ||
      typeof decoded.aggregateType !== "string" || !IDENTIFIER.test(decoded.aggregateType) ||
      typeof decoded.aggregateId !== "string" || !IDENTIFIER.test(decoded.aggregateId) ||
      !Number.isSafeInteger(decoded.schemaVersion) || (decoded.schemaVersion as number) < 1 ||
      !isPlainRecord(decoded.payload) || typeof decoded.occurredAt !== "string" ||
      !Number.isFinite(Date.parse(decoded.occurredAt)) ||
      new Date(decoded.occurredAt).toISOString() !== decoded.occurredAt) {
    throw new Error("Authenticated webhook envelope failed schema or signed-header consistency checks.");
  }
  validateJsonShape(decoded.payload);

  return deepFreeze({
    eventId,
    eventType,
    tenantId: decoded.tenantId,
    schemaVersion: decoded.schemaVersion as number,
    aggregateType: decoded.aggregateType,
    aggregateId: decoded.aggregateId,
    payload: decoded.payload
  } as VerifiedInboundWebhook & { occurredAt: string } & Record<string, unknown>);
}
