export type InboundWebhookHeaders = Readonly<Record<string, string | readonly string[] | undefined>>;
export type VerifiedInboundWebhook = Readonly<{
  eventId: string; eventType: string; tenantId: string; schemaVersion: number;
  aggregateType: string; aggregateId: string; payload: Readonly<Record<string, unknown>>; occurredAt: string;
}>;
export function verifyInboundWebhook(
  rawBody: Buffer | Uint8Array | string,
  headers: InboundWebhookHeaders,
  secret: string,
  nowMs?: number,
  maxClockSkewSeconds?: number
): VerifiedInboundWebhook;
