export type MacAuditEvent = {
  eventId: string; occurredAt: string; action: string; outcome: "SUCCESS" | "DENIED" | "FAILURE";
  actorId?: string; operation?: string; targetType?: string; targetId?: string;
  reasonCode?: string; requestId?: string; integrityVerified: boolean;
};
export type MacAuditEventPage = { items: MacAuditEvent[]; nextCursor?: string | null };
export function isMacAuditEventPage(value: unknown): value is MacAuditEventPage;
