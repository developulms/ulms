export type AnnouncementAudienceKind = "TENANT" | "ROLE" | "COHORT" | "USER";
export type AnnouncementStatus = "DRAFT" | "SCHEDULED" | "PUBLISHED" | "WITHDRAWN";
export type AnnouncementAudienceScope = { kind: AnnouncementAudienceKind; tenantId: string; targetId?: string };
export type AnnouncementCommand = { title: string; body: string; audience: readonly AnnouncementAudienceScope[]; visibility?: "INTERNAL" | "PUBLIC"; state?: "DRAFT" | "SCHEDULED"; publishAt?: string | null; idempotencyKey: string; expectedVersion?: number };
export type AnnouncementRecord = { id: string; tenantId: string; version: number; state: AnnouncementStatus; createdAt: string; updatedAt: string; createdBy: string; title: string; body: string; audience: readonly AnnouncementAudienceScope[]; publishedAt: string | null; withdrawnAt: string | null };
export function validateAnnouncementCommand(value: unknown, context: { tenantId: string; actorId: string }): Readonly<AnnouncementCommand & { tenantId: string; actorId: string; publishAt: string | null }>;
export function validateAnnouncementRecord(value: unknown, expected?: { id?: string; tenantId?: string }): Readonly<AnnouncementRecord>;
