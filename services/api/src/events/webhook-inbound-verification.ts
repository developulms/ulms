import { createHmac, timingSafeEqual } from "node:crypto";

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
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const SIGNATURE = /^sha256=([a-f0-9]{64})$/;
const EVENT_TYPE = /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+){1,7}$/;

function header(headers: InboundWebhookHeaders, name: string): string {
  const matchingKeys = Object.keys(headers).filter(candidate => candidate.toLowerCase() === name);
  const value = matchingKeys.length === 1 ? headers[matchingKeys[0]] : undefined;
  if (typeof value !== "string" || !value || value.length > 256) {
    throw new Error("Inbound webhook authentication headers are missing or ambiguous.");
  }
  return value;
}
function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/**
 * Authenticates a provider webhook over the exact raw request bytes.
 * Call before JSON parsing, then persist eventId atomically with consumer effects.
 */
export function verifyInboundWebhook(
  rawBody: Buffer | Uint8Array | string,
  headers: InboundWebhookHeaders,
  secret: string,
  nowMs = Date.now(),
  maxClockSkewSeconds = 300
): VerifiedInboundWebhook {
  if (typeof secret !== "string" || Buffer.byteLength(secret, "utf8") < 32 || Buffer.byteLength(secret, "utf8") > 4096) {
    throw new Error("Webhook verification secret must contain between 32 and 4096 UTF-8 bytes.");
  }
  if (!Number.isSafeInteger(nowMs) || !Number.isSafeInteger(maxClockSkewSeconds) || maxClockSkewSeconds < 1 || maxClockSkewSeconds > 900) {
    throw new Error("Webhook verification clock settings are invalid.");
  }
  const body = typeof rawBody === "string" ? Buffer.from(rawBody, "utf8") : Buffer.from(rawBody);
  if (body.byteLength === 0 || body.byteLength > MAX_BODY_BYTES) {
    throw new Error("Inbound webhook body is empty or exceeds the 300 KiB limit.");
  }

  const timestamp = header(headers, "x-ulms-timestamp");
  if (!/^(0|[1-9][0-9]{0,11})$/.test(timestamp)) throw new Error("Webhook timestamp is malformed.");
  const timestampSeconds = Number(timestamp);
  if (!Number.isSafeInteger(timestampSeconds) || Math.abs(Math.floor(nowMs / 1000) - timestampSeconds) > maxClockSkewSeconds) {
    throw new Error("Webhook timestamp is outside the permitted replay window.");
  }
  const supplied = header(headers, "x-ulms-signature").match(SIGNATURE);
  if (!supplied) throw new Error("Webhook signature is malformed.");
  const expected = createHmac("sha256", secret).update(timestamp, "utf8").update(".", "utf8").update(body).digest();
  const actual = Buffer.from(supplied[1], "hex");
  if (actual.byteLength !== expected.byteLength || !timingSafeEqual(actual, expected)) {
    throw new Error("Webhook signature verification failed.");
  }

  // Parse only after authenticating the exact bytes.
  let decoded: unknown;
  try { decoded = JSON.parse(body.toString("utf8")); }
  catch { throw new Error("Authenticated webhook body is not valid JSON."); }
  if (!isPlainRecord(decoded)) throw new Error("Authenticated webhook envelope must be a JSON object.");
  const allowed = new Set(["_id", "tenantId", "eventType", "schemaVersion", "aggregateType", "aggregateId", "payload", "occurredAt"]);
  if (Object.keys(decoded).some(key => !allowed.has(key))) throw new Error("Webhook envelope contains unsupported fields.");
  const eventId = header(headers, "x-ulms-event-id");
  const eventType = header(headers, "x-ulms-event-type");
  if (!IDENTIFIER.test(eventId) || !EVENT_TYPE.test(eventType) || decoded._id !== eventId || decoded.eventType !== eventType ||
      typeof decoded.tenantId !== "string" || !IDENTIFIER.test(decoded.tenantId) ||
      typeof decoded.aggregateType !== "string" || !IDENTIFIER.test(decoded.aggregateType) ||
      typeof decoded.aggregateId !== "string" || !IDENTIFIER.test(decoded.aggregateId) ||
      !Number.isSafeInteger(decoded.schemaVersion) || (decoded.schemaVersion as number) < 1 ||
      !isPlainRecord(decoded.payload) || typeof decoded.occurredAt !== "string" ||
      !Number.isFinite(Date.parse(decoded.occurredAt)) || new Date(decoded.occurredAt).toISOString() !== decoded.occurredAt) {
    throw new Error("Authenticated webhook envelope failed schema or signed-header consistency checks.");
  }
  return Object.freeze({
    eventId,
    eventType,
    tenantId: decoded.tenantId,
    schemaVersion: decoded.schemaVersion as number,
    aggregateType: decoded.aggregateType,
    aggregateId: decoded.aggregateId,
    payload: Object.freeze({ ...decoded.payload }),
    occurredAt: decoded.occurredAt
  });
}
