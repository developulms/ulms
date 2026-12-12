import type { CourseResultSnapshot } from "./gradebook-snapshots-contract.mjs";
export type CourseResultReleaseDecision = "RELEASE" | "SUPERSEDE" | "REVOKE";
export interface CourseResultReleaseEvent {
  releaseEventId: string;
  courseOfferingId: string;
  snapshotId: string;
  sourceHash: string;
  eventType: "RELEASE" | "SUPERSEDE" | "REVOKE";
  previousReleaseEventId?: string;
  idempotencyKey: string;
  actorSubjectId: string;
  reason: string;
  occurredAt: string;
  integrityHash: string;
}
export interface CourseResultReleaseHistory {
  items: CourseResultReleaseEvent[];
  limit: 50;
  hasMore: boolean;
  nextCursor: string | null;
}
export interface ReleasedCourseResults {
  status: "NOT_RELEASED" | "REVOKED" | "RELEASED";
  courseOfferingId: string;
  releaseEventId: string | null;
  releaseVersion?: number;
  releasedAt?: string;
  releasedBy?: string;
  snapshot: CourseResultSnapshot | null;
}
export function isCourseResultReleaseEvent(value: unknown, expectedOffering: string, expectedSnapshot?: string): value is CourseResultReleaseEvent;
export function isCourseResultReleaseHistory(value: unknown, expectedOffering: string): value is CourseResultReleaseHistory;
export function isReleasedCourseResults(value: unknown, expectedOffering: string): value is ReleasedCourseResults;
